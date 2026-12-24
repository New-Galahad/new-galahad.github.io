// Everything the player reads and touches. The house fills the screen. Drag a ghost, or choose it and then choose where:
// both do the same thing, so touch, mouse, keyboard, controller and screen readers can all play.
(function () {
  'use strict';
  const S = window.Sim, A = window.Art, LANG = window.LANG, $ = id => document.getElementById(id), root = document.documentElement;
  const disk = { get(k) { try { return JSON.parse(localStorage.getItem('unsettled.' + k)); } catch (e) { return null; } }, set(k, v) { try { localStorage.setItem('unsettled.' + k, JSON.stringify(v)); } catch (e) {} } };
  const q = new URLSearchParams(location.search), test = q.has('test'), ask = m => matchMedia(m).matches;
  const guess = () => { for (const l of navigator.languages || []) { const c = l.toLowerCase().split('-')[0]; if (LANG[c]) return c; } return 'en'; };
  const PACE = { slow: .4, normal: .6, fast: 1 }, DRAG_PACE = .3;
  const set = Object.assign({ lang: guess(), size: 1, contrast: ask('(prefers-contrast: more)'), still: ask('(prefers-reduced-motion: reduce)'), sound: true, pace: 'normal', simple: false, names: false }, test ? null : disk.get('settings'));
  if (!PACE[set.pace]) set.pace = 'normal';
  if (LANG[q.get('lang')]) set.lang = q.get('lang');
  if (q.get('size')) set.size = Number(q.get('size')) || 1;
  if (q.has('simple')) set.simple = true;
  const hurry = test && Number(q.get('speed')) || 1;

  let g = S.create(Number(q.get('seed')) || (Date.now() % 1e9), test ? null : disk.get('house'));
  let chosen = null, open = null, paused = false, last = 0, sure = false, view = null, viewTried = false, drag = null, dragged = false, hush = 0, told = 0;
  const keep = () => { if (!test && !night()) disk.set('house', S.save(g)); };
  const num = n => new Intl.NumberFormat(set.lang).format(n);
  function t(key, vars) {
    const s = LANG[set.lang][key] || LANG.en[key] || key;
    return s.replace(/\{(\w+)\}/g, (m, k) => vars && k in vars ? (typeof vars[k] === 'number' ? num(vars[k]) : vars[k]) : m);
  }
  const nameOf = x => t('names').split('|')[x.name] || t(x.type), room = i => t(S.ROOMS[i]), object = i => t(S.OBJECTS[i]);
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const say = s => { hush = performance.now() + 6500; if ($('status').textContent !== s) $('status').textContent = s; };
  const night = () => g.phase === 'night', shop = () => g.phase === 'home' || g.phase === 'day', byId = id => g.ghosts.find(x => x.id === id);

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

  const flat = () => set.simple || !view;
  function look() {
    root.lang = set.lang; root.dir = LANG[set.lang]._dir; root.style.setProperty('--scale', set.size); document.title = t('title');
    for (const k of ['contrast', 'still', 'simple', 'names']) root.classList.toggle(k, set[k]); root.classList.toggle('big', set.size >= 1.5); root.classList.toggle('paused', paused && night());
    root.classList.toggle('wide', innerWidth > innerHeight);
    if (!set.simple && !viewTried) { viewTried = true; view = window.View3D ? window.View3D($('view'), S) : null; }
    root.classList.toggle('flat', flat());
  }
  // Work out what the controls cover, and fit the house into the rest.
  let shape = '';
  function layout() {
    const w = innerWidth, h = innerHeight, wide = w > h, top = $('bar').offsetHeight, r = $('roster'), pad = { t: top + 6, l: 6, r: 6, b: 8 };
    root.style.setProperty('--top', top + 'px'); root.style.setProperty('--foot', (wide ? 0 : r.offsetHeight) + 'px');
    if (wide) pad[root.dir === 'rtl' ? 'r' : 'l'] = Math.min(r.offsetWidth, w * .3) + 4; else pad.b = Math.min(r.offsetHeight, h * .3) + 60 * Math.min(set.size, 1.3);
    const now = [w, h, pad.t, pad.l, pad.r, pad.b, flat(), devicePixelRatio].join(); if (now === shape) return; shape = now;
    if (!flat()) view.resize(w, h, pad);
    const W = w - pad.l - pad.r, H = h - pad.t - pad.b, put = (el, b, least) => {
      if (least) for (const [a, k] of [['x', 'w'], ['y', 'h']]) { const full = a === 'x' ? w : h, px = b[k] / 100 * full; if (px < 44) { b[a] -= (44 - px) / 2 / full * 100; b[k] = 4400 / full; } }
      el.style.cssText = `left:${b.x}%;top:${b.y}%;width:${b.w}%;height:${b.h}%`;
    };
    for (let i = 0; i < 9; i++) {
      const [x, y, cw, ch] = [pad.l + (i % 3) * W / 3 + 2, pad.t + Math.floor(i / 3) * H * .28 + 2, W / 3 - 4, H * .28 - 4], pc = (X, Y, a, b) => ({ x: X / w * 100, y: Y / h * 100, w: a / w * 100, h: b / h * 100 });
      put($('room' + i), flat() ? pc(x, y, cw, ch) : view.rect(i)); put($('thing' + i), flat() ? pc(x + 2, y + ch * .3, cw * .48, ch * .5) : view.thing(i), true);
    }
    for (let k = 0; k < 3; k++) put($('caller' + k), flat() ? { x: (pad.l + k * W / 3 + 6) / w * 100, y: (pad.t + H * .86) / h * 100, w: (W / 3 - 12) / w * 100, h: H * .14 / h * 100 } : view.caller(k), true);
  }

  function drawBar() {
    const lost = S.missing(g), run = g.phase !== 'home', btn = (cmd, icon, label, id) => `<button data-do="${cmd}" ${id ? `id="${id}"` : ''} aria-label="${esc(label)}" title="${esc(label)}">${A.icon[icon]}</button>`;
    const html = `<span class="stat" role="img" aria-label="${esc(t('dread'))}: ${num(g.dread)}">${A.icon.dread}<span id="dread">${num(g.dread)}</span></span>` +
      (run ? `<span class="stat" role="img" aria-label="${esc(t('night', { n: g.night, m: S.NIGHTS }))}">${[1, 2, 3, 4, 5].map(n => `<i class="pip ${n < g.night ? 'on' : n === g.night ? 'now' : ''}"></i>`).join('')}</span><span class="stat" id="gone" role="img" aria-label="${esc(t('gone3', { n: lost, m: S.LIVES }))}">${[0, 1, 2].map(n => `<i class="${n < S.LIVES - lost ? '' : 'off'}">${A.icon.crate}</i>`).join('')}</span>`
        : `<span class="stat">${esc(t('rank', { n: g.rank }))}</span>`) +
      `<span class="end">${night() ? btn('pause', paused ? 'play' : 'pause', t(paused ? 'resume' : 'pause'), 'pause') : ''}${btn('menu', 'menu', t('menu'))}</span>`;
    const f = document.activeElement && $('bar').contains(document.activeElement) ? document.activeElement.dataset.do : null;
    $('bar').innerHTML = html; if (f) { const el = $('bar').querySelector(`[data-do="${f}"]`); if (el) el.focus(); }
  }

  function makeRooms() {
    $('rooms').innerHTML = S.ROOMS.map((_, i) => `<button class="room" id="room${i}" data-room="${i}"><span class="name"></span><span class="note"></span><span class="spook"></span></button><button class="thing" id="thing${i}" data-room="${i}" data-thing="1">${A.object[S.OBJECTS[i]]}</button>`).join('') +
      [0, 1, 2].map(k => `<button class="caller" id="caller${k}" data-caller="${k}"><span class="face"></span><span class="note"></span></button>`).join('');
  }
  const special = i => !night() ? '' : S.carrier(g, i) ? 'rideHere' : g.argue && g.argue.room === i ? 'argueHere' : g.moved[i] ? 'movedHere' : '';
  function roomState(i) {
    const x = S.ghostIn(g, i);
    if (special(i)) return t(special(i));
    if (!g.open[i]) return S.OPEN_COST[i] && shop() ? t('cost', { n: S.OPEN_COST[i] }) : t('closed');
    if (!g.objects[i]) return g.phase === 'day' ? `${t('reclaim')}. ${t('cost', { n: S.reclaimCost(g) })}` : t('gone');
    if (!x) return t('empty');
    if (x.quiet) return t('quiet');
    if (!night()) return S.likes(x, i) ? t('home') : '';
    return x.wait > 0 ? t('resting', { n: Math.ceil(x.wait) }) : t('ready');
  }
  function drawRooms() {
    for (let i = 0; i < 9; i++) {
      const el = $('room' + i), th = $('thing' + i), x = S.ghostIn(g, i), here = g.people.filter(p => p.room === i && p.state !== 'flee'), wisp = g.wisps.some(w => w.room === i), guard = here.some(p => p.moment > 0), ride = special(i) === 'rideHere' && !g.sunrise;
      const label = [room(i), x ? nameOf(x) : '', roomState(i), night() ? t('people', { n: here.length }) : '', guard ? t('guardHere') : '', wisp ? t('wispHere') : ''].filter(Boolean).join('. ');
      const ready = night() && !!x && !x.quiet && !g.sunrise && x.wait <= 0 && here.length > 0, pick = chosen !== null && g.objects[i], trick = night() && x ? (x.trick > 0 ? t('resting', { n: Math.ceil(x.trick) }) : t('ready')) : '';
      const note = special(i) ? t(special(i)) : shop() && (!g.open[i] || !g.objects[i]) && (g.phase === 'day' || !g.open[i]) ? roomState(i) : '';
      const key = [label, note, ready, pick, special(i), trick, x && x.id, set.lang].join('|'); if (el.dataset.key === key) continue; el.dataset.key = key;
      el.setAttribute('aria-label', label); th.setAttribute('aria-label', [object(i), t(S.OBJECTS[i] + 'Trick'), trick].filter(Boolean).join('. ')); th.title = object(i);
      const n = el.querySelector('.name'), o = el.querySelector('.note'); n.textContent = room(i); o.textContent = note; n.dir = o.dir = root.dir;
      const sp = el.querySelector('.spook'), want = x ? x.type : ''; if (sp.dataset.type !== want) { sp.dataset.type = want; sp.innerHTML = x ? A.ghost[x.type] : ''; }
      const c = el.classList; c.toggle('shut', !g.open[i]); c.toggle('ready', ready || ride); c.toggle('urgent', ride); c.toggle('hush', special(i) === 'argueHere'); c.toggle('hasWisp', wisp); c.toggle('pickable', pick); c.toggle('faint', !!x && (x.quiet || (night() && x.wait > 0)));
      th.classList.toggle('absent', !g.objects[i]); th.hidden = !g.open[i];
    }
    for (let k = 0; k < 3; k++) {
      const el = $('caller' + k), c = shop() ? g.callers[k] : null; el.hidden = !c; if (!c) continue;
      const cost = S.recruitCost(g, c), key = [c.name, c.type, cost, g.dread < cost, set.lang].join(); if (el.dataset.key === key) continue; el.dataset.key = key;
      el.setAttribute('aria-label', [t('caller', { ghost: nameOf(c) }), t(c.type), t('cost', { n: cost })].join('. ')); el.querySelector('.note').textContent = num(cost); el.querySelector('.note').style.color = g.dread < cost ? 'var(--dim)' : 'var(--go)'; el.querySelector('.face').innerHTML = A.ghost[c.type];
    }
  }

  function drawRoster() {
    const box = $('roster'), key = [set.lang, chosen, g.phase, open, ...g.ghosts.map(x => [x.id, x.name, x.room, S.points(x)])].join('|');
    if (box.dataset.key !== key) {
      box.dataset.key = key; const f = document.activeElement && box.contains(document.activeElement) ? document.activeElement.dataset : null, spot = [box.scrollLeft, box.scrollTop];
      box.setAttribute('aria-label', t('ghosts'));
      box.innerHTML = g.ghosts.map(x => `<button class="token ${x.room < 0 ? 'idle' : S.likes(x, x.room) ? 'loved' : x.hates === x.room ? 'hated' : ''}" data-ghost="${x.id}" aria-pressed="${chosen === x.id}"><span class="face">${A.ghost[x.type]}</span><b>${esc(nameOf(x))}</b><small>${num(S.points(x))}</small>${x.room >= 0 ? `<span class="at">${A.object[S.OBJECTS[x.room]]}</span>` : ''}</button>`).join('') +
        (shop() ? `<button class="token" data-do="house" aria-pressed="${open === 'house'}"><span class="face">${A.house}</span><b>${esc(t('house'))}</b><small>${num(g.presence)}</small></button>` : '');
      if (f) { const el = f.ghost ? box.querySelector(`[data-ghost="${f.ghost}"]`) : box.querySelector(`[data-do="${f.do}"]`); if (el) el.focus(); }
      box.scrollLeft = spot[0]; box.scrollTop = spot[1];
    }
    box.querySelectorAll('[data-ghost]').forEach(el => {
      const x = byId(Number(el.dataset.ghost)); if (!x) return; const rest = night() && x.room >= 0 ? Math.min(1, x.wait / S.scareWait(g, x)) : 0;
      el.style.setProperty('--rest', rest.toFixed(2)); el.classList.toggle('resting', rest > 0); el.classList.toggle('silenced', night() && x.quiet && !x.ride); el.classList.toggle('ride', night() && !!x.ride);
      const label = [nameOf(x), t(x.type), t('points', { n: S.points(x) }), x.room >= 0 ? room(x.room) : t('waiting'), night() && x.room >= 0 ? roomState(x.room) : ''].filter(Boolean).join('. '); if (el.getAttribute('aria-label') !== label) el.setAttribute('aria-label', label);
    });
  }

  function drawMain() {
    const h = night() ? `<button class="lights" data-do="lights" aria-disabled="${g.darkLeft < 1 || g.dark > 0}" aria-label="${esc(t('lights'))}. ${esc(t('left', { n: g.darkLeft }))}" title="${esc(t('lights'))}">${A.icon.lights}<small>${num(g.darkLeft)}</small></button>`
      : shop() ? `<button class="go" data-do="begin">${esc(g.phase === 'home' ? t('beginRun', { n: g.run + 1 }) : t('begin', { n: g.night }))}</button>` : '';
    if ($('main').dataset.h !== h) { $('main').dataset.h = h; const had = $('main').contains(document.activeElement); $('main').innerHTML = h; if (had && $('main').firstChild) $('main').firstChild.focus(); }
  }

  // One small card at a time: a ghost, a caller, a closed room, or the house itself.
  function drawCard() {
    const box = $('card'); if (!shop() || open === null) { box.hidden = true; box.innerHTML = ''; return; }
    const f = document.activeElement && box.contains(document.activeElement) ? document.activeElement.dataset.do : null, at = box.scrollTop;
    const shut = `<button class="x" data-do="shut" aria-label="${esc(t('close'))}">✕</button>`, dear = c => g.dread < c, price = c => esc(t('cost', { n: c })); let h = '';
    const [kind, arg] = String(open).split(':'), n = Number(arg), x = kind === 'ghost' ? byId(n) : kind === 'caller' ? g.callers[n] : null;
    if (x) {
      const mine = kind === 'ghost', c = mine ? S.investCost(x) : S.recruitCost(g, x), cap = k => 'stat' + k[0].toUpperCase() + k.slice(1), like = i => `<span>${A.icon.love}${A.object[S.OBJECTS[i]]}${esc(object(i))}</span>`;
      h = `<h2>${A.ghost[x.type]}<span>${esc(nameOf(x))}</span>${shut}</h2><p class="soft">${esc(t(x.type))}. ${esc(t(x.type + 'About'))}</p><div class="stats">` +
        S.STATS.map(k => { const inner = `${A.icon[k]}<small>${esc(t(cap(k)))}</small><b>${num(x.stats[k])}</b>`; return mine ? `<button data-do="invest:${x.id}:${k}" aria-disabled="${dear(c)}" aria-label="${esc(t('raise', { stat: t(cap(k)), n: x.stats[k] }))}. ${price(c)}">${inner}<small class="plus">+1 · ${num(c)}</small></button>` : `<div>${inner}</div>`; }).join('') +
        `</div><p class="tastes" aria-label="${esc(t('loves', { a: object(x.loves[0]), b: object(x.loves[1]) }))}. ${esc(t('hates', { a: object(x.hates) }))}">${x.loves.map(like).join('')}<span>${A.icon.hate}${A.object[S.OBJECTS[x.hates]]}${esc(object(x.hates))}</span></p><p><b>${esc(t(x.knack))}</b> · ${esc(t(x.knack + 'About'))}</p><div class="row">` +
        (mine ? (g.ghosts.length > 1 ? `<button data-do="letgo:${x.id}">${esc(t(sure ? 'letGoSure' : 'letGo', { n: S.refund(x) }))}</button>` : '') : `<button class="go" data-do="invite:${n}" aria-disabled="${dear(c)}">${esc(t('invite'))} · ${num(c)}</button>`) + '</div>';
    } else if (kind === 'house') {
      const c = S.presenceCost(g), offer = i => `<button class="pick" data-do="unlock:${i}" aria-disabled="${dear(S.OPEN_COST[i])}">${A.object[S.OBJECTS[i]]}<span><b>${esc(room(i))}</b><small>${esc(object(i))}: ${esc(t(S.OBJECTS[i] + 'Trick'))}</small><small>${price(S.OPEN_COST[i])}</small></span></button>`;
      h = `<h2>${A.house}<span>${esc(t('house'))}</span>${shut}</h2><div class="cards"><button class="pick" data-do="deepen" aria-disabled="${dear(c)}">${A.house}<span><b>${esc(t('deepen'))}: ${num(g.presence)}</b><small>${esc(t('deepenAbout'))}</small><small>${price(c)}</small></span></button>${[1, 0, 2].filter(i => !g.open[i]).map(offer).join('')}</div>`;
    } else { open = null; return drawCard(); }
    box.innerHTML = h; box.hidden = false; box.scrollTop = at; if (f) { const el = box.querySelector(`[data-do="${f}"]`); if (el) el.focus(); }
  }

  function flatSpot(i, id) { const r = $('room' + i).getBoundingClientRect(); return { x: (r.left + r.width * (.18 + ((id * 7) % 4) * .2)) / innerWidth * 100, y: (r.top + r.height * (.74 + ((id * 5) % 3) * .07)) / innerHeight * 100 }; }
  function drawPeople() {
    const box = $('people'), live = new Set();
    if (flat()) for (const p of g.people) {
      live.add('p' + p.id); let el = $('p' + p.id);
      if (!el) { el = document.createElement('div'); el.id = 'p' + p.id; el.className = 'who'; el.innerHTML = `<b class="spark">◆</b><div class="fear"><i></i></div>${A.person[p.kind]}<div class="carry"></div>`; box.append(el); }
      const s = flatSpot(p.room, p.id), size = Math.min(56, $('room0').offsetWidth * .3); el.style.cssText = `left:${s.x}%;top:${s.y}%;width:${size}px;margin:${-size / 2}px 0 0 ${-size / 2}px`; el.querySelector('i').style.width = Math.round(100 * p.fear / p.nerve) + '%';
      el.classList.toggle('flee', p.state === 'flee'); el.classList.toggle('stun', p.stun > 0); el.classList.toggle('cross', !!g.argue && g.argue.ids.includes(p.id)); el.classList.toggle('moment', p.moment > 0 && p.state !== 'flee');
      const c = el.querySelector('.carry'), w = p.carry >= 0 ? S.OBJECTS[p.carry] : ''; if (c.dataset.w !== w) { c.dataset.w = w; c.innerHTML = w ? A.object[w] : ''; }
    }
    box.querySelectorAll('.who').forEach(el => { if (!live.has(el.id)) el.remove(); });
  }
  function pop(i, id, text, big) {
    let s; if (flat()) s = flatSpot(i, id || 0); else { const p = view.point(i, id); s = { x: p[0], y: p[1] }; }
    const el = document.createElement('div'); el.className = 'pop' + (big ? ' big' : ''); el.textContent = text; el.style.left = s.x + '%'; el.style.top = s.y + '%'; $('people').append(el); setTimeout(() => el.remove(), 1000);
  }
  function drawAll() { look(); drawBar(); drawRoster(); drawMain(); layout(); drawRooms(); drawPeople(); drawCard(); }

  function sheet(kind) {
    const d = $('sheet'), list = (kind === 'title' ? [1, 2, 11] : [1, 13, 2, 11, 12, 3, 4, 5, 8, 9, 10, 6, 7]).map(i => `<li>${esc(t('help' + i))}</li>`).join(''), go = (act, key, v) => `<div class="row"><button class="go" data-do="${act}" autofocus>${esc(t(key, v))}</button>`; let h;
    const pickLang = `<label>${esc(t('language'))}<select data-set="lang">${Object.keys(LANG).map(c => `<option value="${c}" lang="${c}" ${c === set.lang ? 'selected' : ''}>${esc(LANG[c]._name)}</option>`).join('')}</select></label>`, btn = (cmd, key) => `<button data-do="${cmd}">${esc(t(key))}</button>`;
    if (kind === 'title') h = `<h1>${esc(t('title'))}</h1><p>${esc(t('tagline'))}</p>${pickLang}${go('close', 'start')}${btn('settings', 'settings')}</div><ul>${list}</ul>`;
    else if (kind === 'menu') h = `<h1>${esc(t(night() ? 'paused' : 'menu'))}</h1><div class="cards"><button class="go" data-do="${night() ? 'resume' : 'close'}" autofocus>${esc(t(night() ? 'resume' : 'close'))}</button>${btn('book', 'book')}${btn('help', 'help')}${btn('settings', 'settings')}${document.fullscreenEnabled ? btn('fullscreen', 'fullscreen') : ''}</div>`;
    else if (kind === 'help') h = `<h1>${esc(t('help'))}</h1><ul>${list}</ul>${go('close', 'close')}</div>`;
    else if (kind === 'book') {
      const way = w => S.GHOSTS[w] ? A.ghost[w] : A.object[w], n = Object.keys(g.book).length;
      h = `<h1>${esc(t('book'))}</h1><p>${esc(t('pages', { n, m: S.PAGES.length }))}</p>${go('close', 'close')}</div>` + S.KINDS.map(k => `<h2>${esc(t(k))}</h2><ul class="pages">` + [...S.TYPES, ...S.OBJECTS].map(w => { const c = g.book[k + ':' + w]; return `<li class="${c ? 'got' : ''}" aria-label="${esc(t(w) + '. ' + (c ? num(c) : t('notYet')))}"><span aria-hidden="true">${A.person[k]}${way(w)}</span><small aria-hidden="true">${c ? '×' + num(c) : '?'}</small></li>`; }).join('') + '</ul>').join('');
    }
    else if (kind === 'over') h = `<h1>${esc(t(g.last.won ? 'won' : 'lost'))}</h1><p>${esc(g.last.won ? t('wonText', { n: g.rank }) : t('lostText'))}</p><p><b>${esc(t('earned', { n: g.last.earned }))}</b></p><p>${esc(t('tonight', { twist: t(g.twist) }))}</p>${go('close', 'close')}</div>`;
    else if (kind === 'boon') h = `<h1>${esc(t('offer'))}</h1><p>${esc($('status').textContent)}</p><div class="cards">${g.offer.map((b, i) => `<button class="pick" data-do="boon:${b}" ${i ? '' : 'autofocus'}><span><b>${esc(t(b))}</b><small>${esc(t(b + 'About'))}</small></span></button>`).join('')}</div>`;
    else {
      const opt = (v, cur, name) => `<option value="${v}" ${v === cur ? 'selected' : ''}>${esc(name)}</option>`, pct = n => new Intl.NumberFormat(set.lang, { style: 'percent' }).format(n), tick = (k, w) => `<label>${esc(t(w || k))}<input type="checkbox" data-set="${k}" ${set[k] ? 'checked' : ''}></label>`;
      h = `<h1>${esc(t('settings'))}</h1>${pickLang}<label>${esc(t('textSize'))}<select data-set="size">${[1, 1.25, 1.5, 2].map(v => opt(v, set.size, pct(v))).join('')}</select></label><label>${esc(t('speed'))}<select data-set="pace">${['slow', 'normal', 'fast'].map(k => opt(k, set.pace, t(k))).join('')}</select></label>` +
        tick('names', 'showNames') + ['contrast', 'still', 'simple', 'sound'].map(k => tick(k)).join('') + go('close', 'close') + `<button data-do="reset">${esc(t(sure ? 'resetSure' : 'reset'))}</button></div>`;
    }
    d.dataset.kind = kind; d.innerHTML = h; if (!d.open) d.showModal(); const f = d.querySelector('[autofocus]'); if (f) f.focus(); d.scrollTop = 0;
  }

  // What happens when ghost x goes to a place, however it was carried there. onThing means it should possess the object.
  function deliver(x, i, onThing) {
    if (shop()) {
      if (!g.open[i]) { open = 'house'; return drawAll(); }
      if (S.place(g, x.id, i)) { beep(260, 390, .15); keep(); say(S.likes(x, i) ? t('home') : ''); } else say(t('cannot')); return drawAll();
    }
    if (!night()) return;
    let ok;
    if (x.room === i) ok = onThing ? S.possess(g, i) : S.haunt(g, i);
    else { ok = x.room >= 0 && S.awake(g, x.room) === x && S.send(g, x.room, i, onThing); if (ok) beep(420, 620, .2, 'triangle'); }
    if (!ok) say(t('cannot')); flush();
  }
  function welcome(k, i) {
    const c = g.callers[k]; if (!c) return; if (i >= 0 && !g.objects[i]) return say(t('cannot'));
    const x = S.recruit(g, k); if (!x) { say(t(g.ghosts.length >= S.ROSTER ? 'full' : 'needDread')); return; }
    beep(260, 520, .2); tune([392, 523], 'triangle');
    if (i < 0) i = [...x.loves, 7, 4, 8, 6, 5, 3, 1, 0, 2].find(r => g.objects[r] && !S.ghostIn(g, r) && r !== x.hates);
    if (i >= 0) S.place(g, x.id, i); open = 'ghost:' + x.id; keep(); drawAll(); if (g.run === 0) hint(); else say('');
  }
  function onRoom(i, onThing) {
    if (chosen !== null) { const x = byId(chosen); chosen = open = null; say(''); if (x) { deliver(x, i, onThing); return drawAll(); } }
    if (night()) {
      if (S.shake(g, i) || S.gather(g, i)) return flush(); if (S.carrier(g, i) && !S.awake(g, i)) return;
      if (!(onThing ? S.possess(g, i) : S.haunt(g, i))) say(S.ghostIn(g, i) ? roomState(i) : t('cannot')); return flush();
    }
    if (!shop()) return;
    if (!g.open[i]) { open = open === 'house' ? null : 'house'; return drawAll(); }
    if (!g.objects[i]) { if (S.reclaim(g, i)) beep(300, 500, .2); else say(t('needDread')); keep(); return drawAll(); }
    const x = S.ghostIn(g, i); open = x && open !== 'ghost:' + x.id ? 'ghost:' + x.id : null; sure = false; drawAll();
  }
  function onGhost(id) {
    const x = byId(id); if (!x) return; sure = false;
    if (night()) { if (x.ride) { const p = g.people.find(o => o.carry === x.room); if (p && S.shake(g, p.room)) return flush(); } chosen = chosen === id ? null : id; say(chosen ? t('choose', { ghost: nameOf(x) }) : ''); return drawAll(); }
    if (open === 'ghost:' + id && chosen === id) { open = chosen = null; } else { open = 'ghost:' + id; chosen = id; } drawAll();
  }
  function act(cmd) {
    const [name, arg, more] = cmd.split(':');
    if (['menu', 'settings', 'help', 'book'].includes(name)) { sure = false; if (night()) { paused = true; look(); drawBar(); } return sheet(name); }
    if (name === 'close') return $('sheet').close();
    if (name === 'resume') { paused = false; $('sheet').close(); look(); return drawBar(); }
    if (name === 'fullscreen') { const p = document.fullscreenElement ? document.exitFullscreen() : root.requestFullscreen(); if (p && p.catch) p.catch(() => {}); return $('sheet').close(); }
    if (name === 'shut') { open = chosen = null; return drawAll(); }
    if (name === 'house') { open = open === 'house' ? null : 'house'; chosen = null; return drawAll(); }
    if (name === 'reset') { if (!sure) { sure = true; return sheet('settings'); } sure = false; g = S.create(Date.now() % 1e9); chosen = open = null; keep(); $('sheet').close(); say(''); drawAll(); return hint(); }
    if (name === 'pause') { if (!night()) return; paused = !paused; say(paused ? t('pausedAct') : ''); look(); return drawBar(); }
    if (name === 'lights') { if (S.lightsOut(g)) { drawMain(); flush(); } return; }
    if (name === 'boon') { if (S.takeBoon(g, arg)) { keep(); $('sheet').close(); say(''); drawAll(); } return; }
    if (name === 'begin') { keep(); if (!S.startNight(g)) return say(t('needGhost')); chosen = open = null; paused = false; told = 0; say(g.run < 2 && g.night < 2 ? t('hintNight') : ''); return drawAll(); }
    let ok = false;
    if (name === 'letgo') { if (!sure) { sure = true; return drawCard(); } sure = false; ok = S.letGo(g, Number(arg)); open = chosen = null; }
    if (name === 'invite') return welcome(Number(arg), -1);
    if (name === 'invest') ok = S.invest(g, Number(arg), more);
    if (name === 'deepen') ok = S.deepen(g);
    if (name === 'unlock') ok = S.openRoom(g, Number(arg));
    if (ok) { beep(260, 520, .2); keep(); } else say(t('needDread'));
    drawAll();
  }
  const hint = () => { if (g.phase === 'home' && g.run === 0) say(t(g.ghosts.length < 2 ? 'hintCall' : 'hintPlace')); };

  function flush() {
    for (const e of g.events) {
      if (!flat()) view.event(e); const thing = e.object >= 0 ? object(e.object) : e.room >= 0 ? object(e.room) : '';
      if (e.name === 'haunt' || e.name === 'possess') { if (e.name === 'haunt') beep(...VOICE[e.type]); else { THING[e.thing](); say(t('evPossess', { object: thing })); } const el = $('room' + e.room); el.classList.remove('boo'); void el.offsetWidth; el.classList.add('boo'); }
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
      if (e.name === 'dawn') { say(t('dawn', { earned: e.earned, lost: e.lost })); stopDrag(); chosen = null; keep(); drawAll(); if (g.phase === 'boon') sheet('boon'); }
      if (e.name === 'runOver') { keep(); drawAll(); say(''); sheet('over'); }
    }
    g.events.length = 0; if ($('dread')) $('dread').textContent = num(g.dread);
    drawRooms(); drawPeople(); drawRoster(); if (night()) drawMain();
  }

  function frame(now) {
    const dt = Math.min(.1, (now - last) / 1000 || 0), held = paused || $('sheet').open, pace = night() ? (held ? 0 : PACE[set.pace] * hurry * (drag && drag.on ? DRAG_PACE : 1)) : 1; last = now;
    if (night() && !held) { S.tick(g, dt * pace); if (g.run < 2 && g.night < 2 && !told && g.time > 7) { told = 1; say(t('hintObject')); } flush(); }
    if ($('status').textContent && now > hush && !(g.phase === 'home' && g.run === 0) && !(paused && night())) $('status').textContent = '';
    if (!flat() && !document.hidden) view.update(g, dt * pace, set.still);
    pads(); requestAnimationFrame(frame);
  }

  // Dragging. The night slows while a ghost is in hand. Pressing without moving is an ordinary click, handled below.
  function place(x, y) {
    for (const el of document.elementsFromPoint(x, y)) {
      if (el.closest('#roster')) return { bench: true };
      if (el.closest('#bar,#card,#main')) return null;
      const b = el.closest('.room,.thing'); if (b) return { room: Number(b.dataset.room), thing: b.dataset.thing === '1', el: b };
    }
    return null;
  }
  function stopDrag() {
    if (!drag) return; if (drag.on) { root.classList.remove('dragging'); $('held').hidden = true; document.querySelectorAll('.aim').forEach(e => e.classList.remove('aim')); if (view) view.hover(-1, false); }
    drag = null;
  }
  document.addEventListener('pointerdown', e => {
    dragged = false; if (e.button || !e.isPrimary) return; const b = e.target.closest('.token[data-ghost],.room,.thing,.caller'); if (!b || $('sheet').open) return;
    let x = null, k = -1; if (b.dataset.ghost) x = byId(Number(b.dataset.ghost)); else if (b.dataset.caller) { k = Number(b.dataset.caller); x = shop() ? g.callers[k] : null; } else x = S.ghostIn(g, Number(b.dataset.room));
    if (!x || (night() && (x.room < 0 || S.awake(g, x.room) !== x))) return; drag = { x, k, id: e.pointerId, sx: e.clientX, sy: e.clientY, on: false, to: null };
  });
  document.addEventListener('pointermove', e => {
    if (!drag || e.pointerId !== drag.id) return;
    if (!drag.on) { if (Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy) < 9) return; drag.on = true; chosen = null; open = null; root.classList.add('dragging'); $('held').innerHTML = A.ghost[drag.x.type] + '<span></span>'; $('held').hidden = false; $('card').hidden = true; drawRoster(); }
    $('held').style.transform = `translate(${e.clientX}px,${e.clientY}px)`;
    const to = place(e.clientX, e.clientY), usable = to && !to.bench && g.objects[to.room], thing = usable && to.thing && night(); drag.to = to;
    document.querySelectorAll('.aim').forEach(el => el.classList.remove('aim')); if (usable) (thing ? to.el : $('room' + to.room)).classList.add('aim'); if (view) view.hover(usable ? to.room : -1, thing);
    $('held').lastChild.textContent = usable ? (thing ? t('doPossess', { object: object(to.room) }) : room(to.room) + (shop() && S.likes(drag.x, to.room) ? ' ♥' : shop() && drag.x.hates === to.room ? ' ✕' : '')) : '';
    const tag = $('held').lastChild, half = tag.offsetWidth / 2 + 6; tag.style.left = Math.max(half, Math.min(innerWidth - half, e.clientX)) - e.clientX + 'px'; // keep the words on the screen
  });
  document.addEventListener('pointerup', e => {
    if (!drag || e.pointerId !== drag.id) return; const d = drag; stopDrag(); if (!d.on) return; dragged = true; setTimeout(() => { dragged = false; }, 60);
    const to = d.to; if (!to) return drawAll();
    if (d.k >= 0) { if (!to.bench) return welcome(d.k, to.room); return welcome(d.k, -1); }
    if (to.bench) { if (shop()) { S.place(g, d.x.id, -1); keep(); } return drawAll(); }
    if (night() && d.x.room === to.room && !to.thing) return drawAll();
    deliver(d.x, to.room, to.thing); drawRoster();
  });
  document.addEventListener('pointercancel', stopDrag);
  // Without this a phone reads a quick drag as a scroll, and ignores the next tap.
  document.addEventListener('touchmove', e => { if (drag && drag.on && e.cancelable) e.preventDefault(); }, { passive: false });
  document.addEventListener('contextmenu', e => { if (e.target.closest('#stage,#roster')) e.preventDefault(); });

  // Arrow keys and a controller both move focus to the nearest control in that direction.
  function move(dx, dy) {
    const scope = $('sheet').open ? $('sheet') : document.body, all = [...scope.querySelectorAll('button,select,input')].filter(e => e.offsetParent !== null || getComputedStyle(e).position === 'fixed'), cur = document.activeElement;
    if (!all.includes(cur)) return (scope.querySelector('#main button,.go,.token') || all[0]).focus();
    const mid = e => { const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }, [cx, cy] = mid(cur); let best = null, score = 1e9;
    for (const e of all) if (e !== cur) { const [x, y] = mid(e), along = (x - cx) * dx + (y - cy) * dy, off = Math.abs((x - cx) * dy) + Math.abs((y - cy) * dx); if (along > 4 && along + off * 2.2 < score) { score = along + off * 2.2; best = e; } }
    if (best) { best.focus({ focusVisible: true }); best.scrollIntoView({ block: 'nearest', inline: 'nearest' }); }
  }
  let held = {};
  function pads() {
    const pad = [...(navigator.getGamepads ? navigator.getGamepads() : [])].find(Boolean); if (!pad) return;
    const down = i => pad.buttons[i] && pad.buttons[i].pressed, ax = pad.axes[0] || 0, ay = pad.axes[1] || 0;
    const now = { u: down(12) || ay < -.6, d: down(13) || ay > .6, l: down(14) || ax < -.6, r: down(15) || ax > .6, a: down(0), b: down(1), x: down(2), y: down(3), s: down(9) }, hit = k => now[k] && !held[k], el = document.activeElement;
    if (hit('u')) move(0, -1); if (hit('d')) move(0, 1); if (hit('l')) move(-1, 0); if (hit('r')) move(1, 0);
    if (hit('a') && el) el.click();
    if (hit('b')) back();
    if (!$('sheet').open) { if (hit('x') && el && el.dataset.room !== undefined) onRoom(Number(el.dataset.room), true); if (hit('y')) act('lights'); if (hit('s')) act(night() ? 'pause' : 'menu'); }
    held = now;
  }
  function back() { if ($('sheet').open) { if ($('sheet').dataset.kind !== 'boon') $('sheet').close(); } else if (chosen !== null || open !== null) act('shut'); else if (night()) act('pause'); }
  document.addEventListener('keydown', e => {
    const dir = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }[e.key], el = document.activeElement;
    if (dir && !/SELECT|INPUT/.test(el.tagName)) { e.preventDefault(); return move(...dir); }
    if ($('sheet').open || e.ctrlKey || e.metaKey || e.altKey) return;
    if (/^Digit[1-9]$/.test(e.code)) { e.preventDefault(); return onRoom(Number(e.code[5]) - 1, e.shiftKey); } // Shift and a number possesses
    if (e.key === 'Escape') { stopDrag(); return back(); }
    if (e.code === 'KeyP' || (e.code === 'Space' && night() && !(el && el.matches('button:focus-visible')))) { e.preventDefault(); return act('pause'); }
    if (e.code === 'KeyR') act('lights');
    if (e.code === 'KeyE' && el && el.dataset.room !== undefined) onRoom(Number(el.dataset.room), true);
    if (e.code === 'KeyG') { const ids = g.ghosts.filter(x => !night() || (x.room >= 0 && S.awake(g, x.room) === x)).map(x => x.id); if (ids.length) { const n = ids[(ids.indexOf(chosen) + 1) % ids.length]; if (n !== chosen) onGhost(n); } }
  });
  document.addEventListener('click', e => {
    if (dragged) { dragged = false; return; } const b = e.target.closest('button');
    if (!b) { if ((open !== null || chosen !== null) && !e.target.closest('#card,#sheet')) act('shut'); return; }
    if (b.dataset.room !== undefined) onRoom(Number(b.dataset.room), b.dataset.thing === '1'); else if (b.dataset.ghost) onGhost(Number(b.dataset.ghost));
    else if (b.dataset.caller) { const k = 'caller:' + b.dataset.caller; open = open === k ? null : k; chosen = null; drawAll(); } else if (b.dataset.do) act(b.dataset.do);
  });
  $('sheet').addEventListener('cancel', e => { if ($('sheet').dataset.kind === 'boon') e.preventDefault(); });
  // Some browsers let a second Escape through, so a gift can always be reached again.
  $('sheet').addEventListener('close', () => { sure = false; if (g.phase === 'boon') sheet('boon'); else if (!$('status').textContent) hint(); });
  $('sheet').addEventListener('change', e => {
    const k = e.target.dataset.set; if (!k) return; set[k] = e.target.type === 'checkbox' ? e.target.checked : k === 'size' ? Number(e.target.value) : e.target.value;
    if (!test) disk.set('settings', set); $('people').innerHTML = ''; say(''); drawAll(); sheet($('sheet').dataset.kind); const el = $('sheet').querySelector(`[data-set="${k}"]`); if (el) el.focus();
  });
  document.addEventListener('visibilitychange', () => { if (document.hidden && night()) { paused = true; stopDrag(); look(); drawBar(); } });
  addEventListener('resize', () => { look(); layout(); });

  makeRooms(); drawAll(); sheet('title'); requestAnimationFrame(frame);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(layout);
  if (test) window.GAME = { get g() { return g; }, S, get flat() { return flat(); }, get paused() { return paused; }, redraw: drawAll };
})();

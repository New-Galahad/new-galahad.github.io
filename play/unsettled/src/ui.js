// Everything the player sees and touches. Real buttons, so keyboard, touch, controller and screen readers share one path.
(function () {
  'use strict';
  const S = window.Sim, A = window.Art, LANG = window.LANG, $ = id => document.getElementById(id), root = document.documentElement;
  const store = { get() { try { return JSON.parse(localStorage.getItem('unsettled.settings')) || {}; } catch (e) { return {}; } }, set(v) { try { localStorage.setItem('unsettled.settings', JSON.stringify(v)); } catch (e) {} } };
  const q = new URLSearchParams(location.search);
  const guess = () => { for (const l of navigator.languages || []) { const c = l.toLowerCase().split('-')[0]; if (LANG[c]) return c; } return 'en'; };
  const set = Object.assign({ lang: guess(), size: 1, contrast: matchMedia('(prefers-contrast: more)').matches, still: matchMedia('(prefers-reduced-motion: reduce)').matches, sound: true, speed: 1 }, store.get());
  if (LANG[q.get('lang')]) set.lang = q.get('lang');
  if (q.get('size')) set.size = Number(q.get('size')) || 1;

  let g = S.create(Number(q.get('seed')) || (Date.now() % 1e9)), chosen = null, paused = false, last = 0, sig = '';
  const num = n => new Intl.NumberFormat(set.lang).format(n);
  function t(key, vars) {
    const s = LANG[set.lang][key] || LANG.en[key] || key;
    return s.replace(/\{(\w+)\}/g, (m, k) => vars && k in vars ? (typeof vars[k] === 'number' ? num(vars[k]) : vars[k]) : m);
  }
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const say = s => { $('status').textContent = s; };

  let ac;
  function beep(f, to, len, kind) {
    if (!set.sound) return;
    try {
      ac = ac || new (window.AudioContext || window.webkitAudioContext)();
      const o = ac.createOscillator(), v = ac.createGain(), n = ac.currentTime;
      o.type = kind || 'sine'; o.frequency.setValueAtTime(f, n); o.frequency.exponentialRampToValueAtTime(to, n + len);
      v.gain.setValueAtTime(0.09, n); v.gain.exponentialRampToValueAtTime(0.001, n + len);
      o.connect(v).connect(ac.destination); o.start(n); o.stop(n + len);
    } catch (e) {}
  }
  const VOICE = { murmur: [330, 180, .5], knocker: [120, 50, .25, 'square'], chill: [900, 300, .7], shade: [70, 420, .8, 'sawtooth'] };

  function look() {
    root.lang = set.lang; root.dir = LANG[set.lang]._dir; root.style.setProperty('--scale', set.size);
    root.classList.toggle('contrast', set.contrast); root.classList.toggle('still', set.still); root.classList.toggle('moving', !set.still);
    document.title = t('title');
  }

  function drawBar() {
    $('bar').innerHTML = `<span><b>${esc(t('night', { n: g.night, m: S.LAST_NIGHT }))}</b></span><span>${esc(t('dread'))}: <b id="dread">${num(g.dread)}</b></span>` +
      `<span>${esc(t('presence'))}: <b>${num(g.presence)}</b></span><button class="end" data-do="settings">${esc(t('settings'))}</button>`;
  }

  // Rooms are made once and then updated, so keyboard focus is never lost.
  function makeHouse() {
    $('house').innerHTML = S.ROOMS.map((r, i) => `<button class="room" data-room="${i}"><span class="name"></span><span class="scene"><span class="thing">${A.object[S.OBJECTS[i]]}</span><span class="spook"></span></span><span class="note"></span></button>`).join('') +
      S.NEXT.flatMap((list, a) => list.filter(b => b > a).map(b => b - a === 1
        ? `<i class="gap side" style="left:${(b % 3) * 33.33}%;top:${Math.floor(a / 3) * 50 + 30}%"></i>`
        : `<i class="gap floor" style="top:50%;left:${(a % 3) * 33.33 + 20}%"></i>`)).join('') +
      '<i class="gap front" style="left:44%"></i><div id="people" aria-hidden="true"></div>';
  }
  function drawRooms() {
    document.querySelectorAll('.room').forEach((el, i) => {
      const x = S.ghostIn(g, i), has = g.objects[i], here = g.people.filter(p => p.room === i).length;
      const state = !has ? t('gone') : !x ? t('empty') : x.quiet ? t('quiet') : g.phase !== 'night' ? (S.likes(x, i) ? t('home') : t('level', { n: x.level })) : x.wait > 0 ? t('resting', { n: Math.ceil(x.wait) }) : t('ready');
      const note = !has && g.phase === 'day' ? `${t('reclaim')} · ${t('cost', { n: S.reclaimCost(g) })}` : state;
      const label = [t(S.ROOMS[i]), t(S.OBJECTS[i]), x ? t(x.type) : '', note, g.phase === 'night' ? t('people', { n: here }) : ''].filter(Boolean).join('. ');
      const key = label + '|' + (chosen !== null) + g.phase;
      if (el.dataset.key === key) return;
      el.dataset.key = key;
      el.setAttribute('aria-label', label);
      el.querySelector('.name').textContent = t(S.ROOMS[i]); el.querySelector('.name').dir = root.dir;
      el.querySelector('.note').textContent = note; el.querySelector('.note').dir = root.dir;
      const sp = el.querySelector('.spook'), want = x ? x.type : '';
      if (sp.dataset.type !== want) { sp.dataset.type = want; sp.innerHTML = x ? A.ghost[x.type] : ''; }
      el.classList.toggle('absent', !has);
      el.classList.toggle('pickable', g.phase === 'day' && chosen !== null && has);
      el.classList.toggle('ready', g.phase === 'night' && !!x && !x.quiet && x.wait <= 0);
      el.classList.toggle('resting', g.phase === 'night' && !!x && x.wait > 0);
      el.classList.toggle('quiet', !!x && x.quiet);
    });
  }
  const spot = (room, id) => ({ x: (room % 3) * 33.33 + 7 + ((id * 7) % 4) * 6.4, y: Math.floor(room / 3) * 50 + 33 + ((id * 5) % 3) * 3 });
  function drawPeople() {
    const box = $('people'), live = new Set();
    for (const p of g.people) {
      live.add('p' + p.id);
      let el = $('p' + p.id);
      if (!el) { el = document.createElement('div'); el.id = 'p' + p.id; el.className = 'who'; el.innerHTML = `<div class="fear"><i></i></div>${A.person[p.kind]}<div class="carry"></div>`; box.append(el); }
      const s = spot(p.room, p.id);
      el.style.left = s.x + '%'; el.style.top = s.y + '%';
      el.querySelector('i').style.width = Math.round(100 * p.fear / p.nerve) + '%';
      el.classList.toggle('flee', p.state === 'flee'); el.classList.toggle('stun', p.stun > 0);
      const c = el.querySelector('.carry'), w = p.carry >= 0 ? S.OBJECTS[p.carry] : '';
      if (c.dataset.w !== w) { c.dataset.w = w; c.innerHTML = w ? A.object[w] : ''; }
    }
    box.querySelectorAll('.who').forEach(el => { if (!live.has(el.id)) el.remove(); });
  }
  function pop(room, id, text) {
    const s = spot(room, id), el = document.createElement('div');
    el.className = 'pop'; el.textContent = text; el.style.left = s.x + '%'; el.style.top = s.y + '%';
    $('people').append(el); setTimeout(() => el.remove(), 1000);
  }

  function drawActions() {
    const day = g.phase === 'day';
    $('actions').innerHTML = day ? `<button class="go" data-do="begin">${esc(t('begin'))}</button><button data-do="help">${esc(t('help'))}</button>`
      : g.phase === 'night' ? `<button class="go" data-do="pause">${esc(t(paused ? 'resume' : 'pause'))}</button>` : `<button class="go" data-do="again">${esc(t('again'))}</button>`;
  }
  const buy = (act, art, name, about, cost) => `<button class="card" data-do="${act}" aria-disabled="${g.dread < cost}">${art}<span><b>${esc(name)}</b><small>${esc(about)}</small><small>${esc(t('cost', { n: cost }))}</small></span></button>`;
  function drawPanel() {
    if (g.phase !== 'day') { $('panel').innerHTML = ''; return; }
    const keep = document.activeElement && document.activeElement.dataset ? document.activeElement.dataset.do : null;
    const mine = g.ghosts.map(x => `<button class="card" data-do="choose:${x.id}" aria-pressed="${chosen === x.id}">${A.ghost[x.type]}<span><b>${esc(t(x.type))}</b><small>${esc(t('level', { n: x.level }))} · ${esc(x.room >= 0 ? t(S.ROOMS[x.room]) : t('waiting'))}</small></span></button>`).join('');
    const pick = g.ghosts.find(x => x.id === chosen);
    const up = (pick ? buy('strengthen:' + pick.id, A.ghost[pick.type], t('strengthen') + ': ' + t(pick.type), t('level', { n: pick.level + 1 }), S.levelCost(pick)) : '') +
      buy('deepen', A.object.portrait, t('deepen'), t('level', { n: g.presence + 1 }), S.presenceCost(g));
    $('panel').innerHTML = `<h2>${esc(t('ghosts'))}</h2><div class="cards">${mine}</div><h2>${esc(t('strengthen'))}</h2><div class="cards">${up}</div><h2>${esc(t('recruit'))}</h2><div class="cards">` +
      S.TYPES.map(k => buy('recruit:' + k, A.ghost[k], t(k), t(k + 'About'), S.recruitCost(g, k))).join('') + '</div>';
    if (keep) { const el = $('panel').querySelector(`[data-do="${keep}"]`); if (el) el.focus(); }
  }
  function drawAll() { look(); drawBar(); drawRooms(); drawPeople(); drawActions(); drawPanel(); }

  function sheet(kind) {
    const d = $('sheet'); let html;
    const helpText = [1, 2, 3, 4, 5].map(i => `<li>${esc(t('help' + i))}</li>`).join('');
    const langs = Object.keys(LANG).map(c => `<option value="${c}" lang="${c}" ${c === set.lang ? 'selected' : ''}>${esc(LANG[c]._name)}</option>`).join('');
    const pickLang = `<label>${esc(t('language'))}<select data-set="lang">${langs}</select></label>`;
    if (kind === 'title') html = `<h1>${esc(t('title'))}</h1><p>${esc(t('tagline'))}</p><ul>${helpText}</ul>${pickLang}<div class="row"><button class="go" data-do="close" autofocus>${esc(t('start'))}</button><button data-do="settings">${esc(t('settings'))}</button></div>`;
    else if (kind === 'help') html = `<h1>${esc(t('help'))}</h1><ul>${helpText}</ul><div class="row"><button class="go" data-do="close" autofocus>${esc(t('close'))}</button></div>`;
    else if (kind === 'end') html = `<h1>${esc(t(g.phase))}</h1><p>${esc(t(g.phase + 'Text'))}</p><div class="row"><button class="go" data-do="again" autofocus>${esc(t('again'))}</button></div>`;
    else {
      const opt = (v, cur, name) => `<option value="${v}" ${v === cur ? 'selected' : ''}>${esc(name)}</option>`, pct = n => new Intl.NumberFormat(set.lang, { style: 'percent' }).format(n);
      const tick = (k, name) => `<label>${esc(name)}<input type="checkbox" data-set="${k}" ${set[k] ? 'checked' : ''}></label>`;
      html = `<h1>${esc(t('settings'))}</h1>${pickLang}<label>${esc(t('textSize'))}<select data-set="size">${[1, 1.25, 1.5, 2].map(v => opt(v, set.size, pct(v))).join('')}</select></label>` +
        `<label>${esc(t('speed'))}<select data-set="speed">${opt(.6, set.speed, t('slow'))}${opt(1, set.speed, t('normal'))}${opt(1.6, set.speed, t('fast'))}</select></label>` +
        tick('contrast', t('contrast')) + tick('still', t('motion')) + tick('sound', t('sound')) + `<div class="row"><button class="go" data-do="close" autofocus>${esc(t('close'))}</button></div>`;
    }
    d.dataset.kind = kind; d.innerHTML = html; if (!d.open) d.showModal();
  }

  function onRoom(i) {
    if (g.phase === 'night') { if (S.haunt(g, i)) flush(); return; }
    if (g.phase !== 'day') return;
    if (!g.objects[i]) { if (S.reclaim(g, i)) beep(300, 500, .2); else say(t('needDread')); return drawAll(); }
    if (chosen !== null) { S.place(g, chosen, i); beep(260, 390, .15); chosen = null; say(''); return drawAll(); }
    const x = S.ghostIn(g, i); if (x) choose(x.id);
  }
  function choose(id) { chosen = chosen === id ? null : id; const x = g.ghosts.find(y => y.id === chosen); say(x ? t('choose', { ghost: t(x.type) }) : ''); drawAll(); }
  function act(cmd) {
    const [name, arg] = cmd.split(':');
    if (name === 'settings' || name === 'help') { if (g.phase === 'night') { paused = true; drawActions(); } return sheet(name); }
    if (name === 'close') return $('sheet').close();
    if (name === 'again') { g = S.create(Date.now() % 1e9); chosen = null; paused = false; if ($('sheet').open) $('sheet').close(); say(''); return drawAll(); }
    if (name === 'pause') { paused = !paused; return drawActions(); }
    if (name === 'begin') { chosen = null; if (!S.startNight(g)) return say(t('needGhost')); paused = false; say(''); return drawAll(); }
    if (name === 'choose') return choose(Number(arg));
    let ok;
    if (name === 'recruit') { const x = S.recruit(g, arg); ok = !!x; if (x) { chosen = x.id; say(t('choose', { ghost: t(x.type) })); } }
    if (name === 'strengthen') ok = S.strengthen(g, Number(arg));
    if (name === 'deepen') ok = S.deepen(g);
    if (ok) beep(260, 520, .2); else say(t('needDread'));
    drawAll();
  }

  function flush() {
    for (const e of g.events) {
      if (e.name === 'haunt') { beep(...VOICE[e.type]); const el = document.querySelector(`[data-room="${e.room}"]`); el.classList.remove('boo'); void el.offsetWidth; el.classList.add('boo'); }
      if (e.name === 'scare') pop(e.room, e.id, num(e.amount) + (e.chain > 1 ? ' ×' + num(e.chain) : ''));
      if (e.name === 'arrived') say(t('evArrived', { who: t(e.kind) }));
      if (e.name === 'taken') { say(t('evTaken', { object: t(S.OBJECTS[e.room]) })); beep(200, 120, .3, 'triangle'); }
      if (e.name === 'lost') { say(t('evLost', { object: t(S.OBJECTS[e.room]) })); beep(160, 60, .6, 'triangle'); }
      if (e.name === 'dropped') say(t('evDropped', { object: t(S.OBJECTS[e.room]) }));
      if (e.name === 'fled') { say(t('evFled', { who: t(e.kind), n: e.gain })); beep(500, 1100, .25); }
      if (e.name === 'quieted') say(t('evQuieted', { ghost: t(e.type) }));
      if (e.name === 'dawn') { say(t('dawn', { earned: e.earned, lost: e.lost })); drawAll(); if (g.phase !== 'day') sheet('end'); }
    }
    g.events.length = 0;
    if ($('dread')) $('dread').textContent = num(g.dread);
    drawRooms(); drawPeople();
  }

  function frame(now) {
    const dt = Math.min(.1, (now - last) / 1000 || 0); last = now;
    if (g.phase === 'night' && !paused && !$('sheet').open) { S.tick(g, dt * set.speed); flush(); }
    pads(); requestAnimationFrame(frame);
  }

  // Arrow keys and a controller both move focus to the nearest control in that direction.
  function move(dx, dy) {
    const scope = $('sheet').open ? $('sheet') : document.body;
    const all = [...scope.querySelectorAll('button,select,input')].filter(e => e.offsetParent !== null), cur = document.activeElement;
    if (!all.includes(cur)) return all[0] && all[0].focus();
    const mid = e => { const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }, [cx, cy] = mid(cur);
    let best = null, score = 1e9;
    for (const e of all) if (e !== cur) {
      const [x, y] = mid(e), along = (x - cx) * dx + (y - cy) * dy, off = Math.abs((x - cx) * dy) + Math.abs((y - cy) * dx);
      if (along > 4 && along + off * 2.2 < score) { score = along + off * 2.2; best = e; }
    }
    if (best) { best.focus(); best.scrollIntoView({ block: 'nearest' }); }
  }
  let held = {};
  function pads() {
    const pad = [...(navigator.getGamepads ? navigator.getGamepads() : [])].find(Boolean); if (!pad) return;
    const down = i => pad.buttons[i] && pad.buttons[i].pressed, ax = pad.axes[0] || 0, ay = pad.axes[1] || 0;
    const now = { u: down(12) || ay < -.6, d: down(13) || ay > .6, l: down(14) || ax < -.6, r: down(15) || ax > .6, a: down(0), b: down(1), s: down(9) };
    const hit = k => now[k] && !held[k];
    if (hit('u')) move(0, -1); if (hit('d')) move(0, 1); if (hit('l')) move(-1, 0); if (hit('r')) move(1, 0);
    if (hit('a') && document.activeElement) document.activeElement.click();
    if (hit('b') && $('sheet').open) $('sheet').close();
    if (hit('s') && g.phase === 'night') act('pause');
    held = now;
  }
  document.addEventListener('keydown', e => {
    const dir = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }[e.key];
    if (dir && !/SELECT|INPUT/.test(document.activeElement.tagName)) { e.preventDefault(); return move(...dir); }
    if ($('sheet').open || e.ctrlKey || e.metaKey || e.altKey) return;
    if (/^[1-6]$/.test(e.key)) onRoom(Number(e.key) - 1);
    if (e.code === 'KeyP' && g.phase === 'night') act('pause');
  });
  document.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.room !== undefined) onRoom(Number(b.dataset.room)); else if (b.dataset.do) act(b.dataset.do);
  });
  $('sheet').addEventListener('change', e => {
    const k = e.target.dataset.set; if (!k) return;
    set[k] = e.target.type === 'checkbox' ? e.target.checked : k === 'lang' ? e.target.value : Number(e.target.value);
    store.set(set); say(''); drawAll(); const kind = $('sheet').dataset.kind; sheet(kind); const el = $('sheet').querySelector(`[data-set="${k}"]`); if (el) el.focus();
  });
  document.addEventListener('visibilitychange', () => { if (document.hidden && g.phase === 'night') { paused = true; drawActions(); } });

  makeHouse(); drawAll(); sheet('title'); requestAnimationFrame(frame);
  if (q.has('test')) window.GAME = { get g() { return g; }, S };
})();

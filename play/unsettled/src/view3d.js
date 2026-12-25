// The 3D dollhouse, seen from above. It only draws. The rules never need it. Models and paint are in models.js.
// The look: a lamplit miniature on a dark night. The living bring warm light. Ghosts are the only cold glow in the house.
(function () {
  'use strict';
  const GARDEN = [-3.6, 0, 3.6], SIZE = 4, UP = .8, TALL = 2.5;

  window.View3D = function (canvas, S, fixed) {
    const T = window.THREE; if (!T) return null;
    let gl; try { gl = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); } catch (e) { return null; }
    const M = window.Models(T), scene = new T.Scene(), cam = new T.PerspectiveCamera(30, 1, 1, 120), PI = Math.PI;
    gl.shadowMap.enabled = true; gl.toneMapping = T.ACESFilmicToneMapping; gl.toneMappingExposure = 1.12; scene.background = new T.Color(0x0b1226); scene.fog = new T.FogExp2(0x0e1730, .011);
    // Quality steps down by itself on a slow device: 2 is sharp with glow, 1 is softer with glow, 0 is plain.
    let level = fixed === undefined ? 2 : fixed, slow = [], since = 0, size = [300, 300]; const composer = new T.EffectComposer(gl, new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType, samples: 4 }));
    composer.addPass(new T.RenderPass(scene, cam)); const bloom = new T.UnrealBloomPass(new T.Vector2(64, 64), .34, .5, 1); composer.addPass(bloom); composer.addPass(new T.OutputPass());
    const ratio = () => Math.min(window.devicePixelRatio || 1, [1, 1.3, 2][level]);
    function fit() { gl.setPixelRatio(ratio()); gl.setSize(size[0], size[1], false); composer.setPixelRatio(ratio()); composer.setSize(size[0], size[1]); }
    function pace(dt) { if (fixed !== undefined || document.hidden) return; since += dt; if (since < 1.5) return; slow.push(dt); if (slow.length < 50) return; const mean = slow.sort((a, b) => a - b)[25]; slow = []; if (mean > .034 && level > 0) { level--; since = 0; fit(); } }

    const sky = new T.HemisphereLight(0x8fa4ff, 0x30264a, 1), sun = new T.DirectionalLight(0xffffff, 2); const fill = new T.DirectionalLight(0xffe2c4, .9); fill.position.set(0, 7, 14); scene.add(sky, sun, sun.target, fill); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
    Object.assign(sun.shadow.camera, { left: -13, right: 13, top: 13, bottom: -13, near: 1, far: 50 }); sun.shadow.bias = -.0008; sun.shadow.normalBias = .035; sun.shadow.radius = 3;
    // Dusk while you set up, moonlight at night, a pale gold dawn. [sky, ground, strength, sun, strength, lamps, exposure, sun position]
    const MOOD = { evening: [0xb7a2e6, 0x4a3350, 1.25, 0xff9e6b, 1.9, 1, 1.1, [-11, 11, 5]], night: [0x8494e6, 0x3a2c55, 1.35, 0x9db4ff, 1.5, 1.05, 1.15, [-8, 14, 7]], dawn: [0xffd0b8, 0x5a4460, 1.7, 0xffc187, 3, .25, 1.1, [12, 8, 6]] }, tint = new T.Color();

    const mid = i => [(i % 3 - 1) * SIZE, (Math.floor(i / 3) - 1) * SIZE], spot = (room, n) => { const [x, z] = mid(room); return [x + [-.1, 1.15, -1.25, .5][n % 4], z + [.75, 1.35, 1.4, 1.75][n % 4] - (n > 3 ? .5 : 0)]; };
    const basic = (c, o) => new T.MeshBasicMaterial(Object.assign({ color: c }, o)), flatBox = (p, w, h, d, m, x, y, z) => { const o = new T.Mesh(new T.BoxGeometry(w, h, d), m); o.position.set(x, y, z); p.add(o); return o; };
    const garden = M.garden(); scene.add(garden);
    const mist = [...Array(9)].map((_, i) => { const m = M.soft(11, 0xa9bcf0, .1, false); m.rotation.x = -PI / 2; m.position.set((i % 3 - 1) * 11 + 2, .25 + (i % 4) * .12, 7.5 + Math.floor(i / 3) * 2.4 - (i % 3 === 1 ? 0 : 7)); if (i % 3 === 1) m.position.z = 9 + Math.floor(i / 3) * 1.8; m.scale.y = .55; m.userData.x = m.position.x; scene.add(m); return m; });
    const flies = (() => { const n = 34, a = new Float32Array(n * 3), g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(a, 3)); const p = new T.Points(g, new T.PointsMaterial({ color: new T.Color(0xd8ff8a).multiplyScalar(1.8), size: .12, transparent: true, depthWrite: false, blending: T.AdditiveBlending })); p.frustumCulled = false; scene.add(p); return p; })();

    // One warm light a room. The number never changes, only how bright each is, so nothing stutters.
    const lights = [...Array(9)].map((_, i) => { const [x, z] = mid(i), l = new T.PointLight(0xffb066, 0, 4.6, 1.35); l.position.set(x + .35, 2.1, z + .55); l.userData.on = 0; scene.add(l); return l; });
    let shell = null, shellKey = ''; const things = [], floors = [], lamps = [], ghosts = new Map(), people = new Map(), waiting = [], runaways = [], decor = [], decorKey = [], shake = new Array(9).fill(0), glow = new Array(9).fill(0), sparks = [];

    const sparkTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, '#fff'); g.addColorStop(.25, 'rgba(255,255,255,.8)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return new T.CanvasTexture(c); })();
    function build(open) {
      if (shell) scene.remove(shell); shell = new T.Group(); scene.add(shell); lamps.length = 0; const k = M.kit(), CUT = 0x241a30, WOOD = 0x5a3823, shut = !S ? [] : open;
      const slab = (w, h, d, x, z, c) => k.box(w, h, d, c, x, h / 2 - .02, z, null, .02).box(w + .05, .07, d + .05, CUT, x, h, z, null, .015);
      const paper = (i, high, w, h, x, z, ry, u) => { const g = new T.PlaneGeometry(w, h), a = g.attributes.uv; for (let n = 0; n < 4; n++) a.setX(n, u + a.getX(n) * w / 4); const m = new T.Mesh(g, M.paper(i, high)); m.position.set(x, h / 2, z); m.rotation.y = ry; m.receiveShadow = true; shell.add(m); };
      for (let i = 0; i < 9; i++) {
        const [x, z] = mid(i), c = i % 3, r = Math.floor(i / 3), on = shut[i], f = new T.MeshLambertMaterial({ map: M.floor(i), color: on ? 0xffffff : 0x3a3346, emissive: 0 }), pl = new T.Mesh(new T.PlaneGeometry(SIZE, SIZE), f); pl.rotation.x = -PI / 2; pl.position.set(x, .001, z); pl.receiveShadow = true; shell.add(pl); floors[i] = f;
        const back = r ? UP : TALL, trim = M.LOOK[i].trim, doorBack = r > 0 && on && open[i - 3], doorLeft = c > 0 && on && open[i - 1], left = c ? UP : 1.35;
        if (doorBack) for (const s of [-1, 1]) { slab(1.3, back, .2, x + s * 1.45, z - 2, trim); if (on) paper(i, false, 1.24, back, x + s * 1.42, z - 1.895, 0, s < 0 ? 0 : .68); k.box(.12, back + .1, .3, WOOD, x + s * .8, back / 2, z - 2, null, .03); } else { slab(SIZE + .2, back, .2, x, z - 2, trim); if (on || !r) paper(i, !r, 3.8, back, x, z - 1.895, 0, .02); }
        if (doorLeft) for (const s of [-1, 1]) { slab(.2, left, 1.3, x - 2, z + s * 1.45, trim); paper(i, false, 1.24, left, x - 1.895, z + s * 1.42, PI / 2, s < 0 ? .68 : 0); paper(i - 1, false, 1.24, left, x - 2.105, z + s * 1.42, -PI / 2, s < 0 ? .68 : 0); k.box(.3, left + .1, .12, WOOD, x - 2, left / 2, z + s * .8, null, .03); } else { slab(.2, left, SIZE + .2, x - 2, z, trim); if (on) paper(i, false, 3.8, left, x - 1.895, z, PI / 2, .02); if (c && open[i - 1]) paper(i - 1, false, 3.8, left, x - 2.105, z, -PI / 2, .02); }
        if (c === 2) { slab(.2, 1.35, SIZE + .2, x + 2, z, trim); if (on) paper(i, false, 3.8, 1.35, x + 1.895, z, -PI / 2, .02); }
        if (r === 2) { if (i === S.DOOR) for (const s of [-1, 1]) { slab(1.3, .3, .2, x + s * 1.45, z + 2, 0xd8c9ac); k.box(.2, .75, .3, WOOD, x + s * .82, .37, z + 2, null, .04).ball(.12, 0xe0a83e, x + s * .82, .84, z + 2); } else slab(SIZE + .2, .3, .2, x, z + 2, 0xd8c9ac); }
        if (!r) for (const o of [-1.05, 1.05]) { k.box(.98, 1.34, .1, 0xe9dcc3, x + o, 1.52, z - 1.9, null, .03).box(1.1, .09, .2, 0xe9dcc3, x + o, .84, z - 1.86, null, .02); const p = new T.Mesh(new T.PlaneGeometry(.78, 1.14), basic(new T.Color(0x7f9cff).multiplyScalar(on ? 1.25 : .6))); p.position.set(x + o, 1.52, z - 1.845); shell.add(p); k.box(.05, 1.14, .03, 0xe9dcc3, x + o, 1.52, z - 1.83).box(.78, .05, .03, 0xe9dcc3, x + o, 1.52, z - 1.83); if (on) { const beam = M.soft(2, 0x7f9cff, .32); beam.rotation.x = -PI / 2; beam.scale.set(.75, 1.5, 1); beam.position.set(x + o, .03, z - .6); shell.add(beam); } }
        if (on) { const d = M.kit(); M.dress[i](d); const m = d.mesh(); m.position.set(x, 0, z); shell.add(m); const t = M.object[S.OBJECTS[i]](); t.position.set(x - .95, 0, z - (i === 3 ? 1.05 : 1.35)); shell.add(t); things[i] = t; const mark = M.soft(3, 0x55c8ff, .5); mark.rotation.x = -PI / 2; mark.position.set(0, .035, .25); mark.scale.set(1, .8, 1); t.add(mark); t.userData.mark = mark; const pa = new Float32Array(21); for (let n = 0; n < 7; n++) pa.set([Math.cos(n * .9) * (.75 + n % 2 * .25), .3 + n * .25, .35 + Math.sin(n * .9) * .3], n * 3); const pg = new T.BufferGeometry(); pg.setAttribute('position', new T.Float32BufferAttribute(pa, 3)); const twinkle = new T.Points(pg, new T.PointsMaterial({ color: new T.Color(0x66d0ff).multiplyScalar(2.4), size: .5, map: sparkTex, transparent: true, depthWrite: false, blending: T.AdditiveBlending })); t.add(twinkle); t.userData.twinkle = twinkle; /* the one sign of a thing that can be haunted. Decoration never has it */ const l = M.lamp(); l.position.set(x + 1.72, 0, z + (i === 3 || i === 6 ? -1.0 : -.95)); shell.add(l); lamps[i] = l; const p = M.soft(3.4, 0xff9a45, .3); p.rotation.x = -PI / 2; p.position.set(x + .9, .02, z - .3); shell.add(p); l.userData.pool = p; }
        else { things[i] = null; lamps[i] = null; for (const a of [-.62, .55]) k.box(3.9, .12, .42, 0x6b4a34, x, .75 + a * .1, z + .1, [0, a, 0], .02); for (const o of [-1.2, .2, 1.3]) k.box(.9, .5 + (o + 2) * .12, .8, 0xb9b3c4, x + o, .3, z - .9 + Math.abs(o) * .3, [0, o, 0], .16); }
      }
      k.box(1.5, .05, .7, 0x9a6a3a, 0, .02, 6.35, null, .02); shell.add(k.mesh());
    }

    // How a room feels, shown: the lamp out when dark, frost and blue light when cold, puddles when damp, cobwebs when dusty, bare white when repainted.
    const frostTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'); let s = 5; const r = () => { s = s * 16807 % 2147483647; return s / 2147483647; }; for (let n = 0; n < 900; n++) { const a = r() * 6.28, e = .5 + Math.pow(r(), .35) * .5, px = 128 + Math.cos(a) * 180 * e, py = 128 + Math.sin(a) * 180 * e; x.strokeStyle = `rgba(225,242,255,${.1 + r() * .35})`; x.lineWidth = 1.3; for (let k = 0; k < 3; k++) { const b = k / 3 * 3.14 + a; x.beginPath(); x.moveTo(px - Math.cos(b) * 9, py - Math.sin(b) * 9); x.lineTo(px + Math.cos(b) * 9, py + Math.sin(b) * 9); x.stroke(); } } const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t; })();
    const webTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'); x.strokeStyle = 'rgba(240,238,250,.85)'; x.lineWidth = 2; for (let n = 0; n <= 6; n++) { const a = n / 6 * 1.57; x.beginPath(); x.moveTo(0, 0); x.lineTo(Math.cos(a) * 250, Math.sin(a) * 250); x.stroke(); } for (let r = 40; r < 240; r += 36) { x.beginPath(); for (let n = 0; n <= 6; n++) { const a = n / 6 * 1.57, q = n ? 'quadraticCurveTo' : 'moveTo', m = (n - .5) / 6 * 1.57; if (n) x[q](Math.cos(m) * r * .86, Math.sin(m) * r * .86, Math.cos(a) * r, Math.sin(a) * r); else x[q](r, 0); } x.stroke(); } return new T.CanvasTexture(c); })();
    const water = new T.MeshStandardMaterial({ color: 0x2f6f96, roughness: .38, metalness: .1, transparent: true, opacity: .72, emissive: 0x0d3550, emissiveIntensity: .7 });
    function mood(g, i) {
      const a = g.open[i] ? S.airs(g, i) : [], key = a.join() + !!g.stripped[i] + g.open[i]; if (decorKey[i] === key) return a; decorKey[i] = key; if (decor[i]) scene.remove(decor[i]); const d = decor[i] = new T.Group(), [x, z] = mid(i); d.position.set(x, 0, z); scene.add(d);
      const sheet = (w, h, m, X, Y, Z, rx, ry) => { const o = new T.Mesh(new T.PlaneGeometry(w, h), m); o.position.set(X, Y, Z); o.rotation.set(rx || 0, ry || 0, 0); d.add(o); return o; };
      if (a.includes('cold')) sheet(3.8, 3.8, basic(0xcfe8ff, { map: frostTex, transparent: true, depthWrite: false, opacity: .62 }), 0, .035, 0, -PI / 2);
      if (a.includes('damp')) for (const [X, Z, r, s] of [[.95, .75, .72, .6], [-.35, 1.5, .34, .7], [1.6, 1.55, .22, .8], [-1.4, .1, .26, .7]]) { const o = new T.Mesh(new T.CircleGeometry(r, 26), water); o.rotation.x = -PI / 2; o.scale.y = s; o.position.set(X, .03, Z); o.receiveShadow = true; d.add(o); }
      if (a.includes('dusty')) { const m = basic(0xffffff, { map: webTex, transparent: true, depthWrite: false, side: T.DoubleSide, opacity: .8 }), w = sheet(1.5, 1.5, m, 1.2, .74, -1.2, -PI / 2); w.rotation.z = PI; w.rotation.x = -PI / 2; const v = sheet(.75, .75, m, -1.5, .43, -1.86); v.rotation.z = 0; const n = 26, P = new Float32Array(n * 3); for (let q = 0; q < n; q++) { P[q * 3] = Math.sin(q * 7.1) * 1.7; P[q * 3 + 1] = .3 + (q * .37) % 1.3; P[q * 3 + 2] = Math.cos(q * 4.7) * 1.7; } const b = new T.BufferGeometry(); b.setAttribute('position', new T.Float32BufferAttribute(P, 3)); const dust = new T.Points(b, new T.PointsMaterial({ color: 0xffe3b0, size: .045, transparent: true, opacity: .75, depthWrite: false })); d.add(dust); d.userData.dust = dust; }
      if (g.open[i] && floors[i]) { floors[i].map = M.floor(i, !!g.stripped[i]); floors[i].color.setHex(g.stripped[i] ? 0xffffff : 0xffffff); if (g.stripped[i]) { sheet(3.8, 3.8, basic(0xe9edf2, { transparent: true, opacity: .55, depthWrite: false }), 0, .02, 0, -PI / 2); } } return a;
    }

    // A small bar of fear over each head, always facing the player.
    function addBar(m) { const bar = new T.Group(), q = (w, h, c, z, o) => { const b = new T.Mesh(new T.PlaneGeometry(w, h), basic(c, { depthTest: false, transparent: true, fog: false })); b.position.z = z; b.renderOrder = o; bar.add(b); return b; }; q(1.0, .19, 0x0b0910, 0, 10); m.userData.fill = q(.92, .11, 0xff6d5a, .01, 11); bar.position.y = 1.6; bar.scale.setScalar(.82); m.add(bar); m.userData.bar = bar; }
    // Little bursts of light when something happens.
    function burst(x, y, z, color, n) { const c = n || 16, a = new Float32Array(c * 3), v = []; for (let i = 0; i < c; i++) { a.set([x, y, z], i * 3); const t = i / c * 6.28; v.push([Math.cos(t) * (1 + i % 3 * .6), 1.4 + (i % 4) * .6, Math.sin(t) * (1 + i % 3 * .6)]); } const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(a, 3)); const p = new T.Points(g, new T.PointsMaterial({ color: new T.Color(color).multiplyScalar(2), size: .22, map: sparkTex, transparent: true, depthWrite: false, blending: T.AdditiveBlending })); p.frustumCulled = false; scene.add(p); sparks.push({ p, v, t: 0 }); }

    const v = new T.Vector3(); function project(x, y, z) { v.set(x, y, z).project(cam); return [(v.x + 1) * 50, (1 - v.y) * 50]; }
    let clock = 0, first = true, aim = { room: -1, object: false }, lift = 1.12;

    return {
      get level() { return level; },
      // The picture fills the screen. pad is how much of each side the controls cover, so the house sits in the clear part.
      resize(w, h, pad) {
        size = [w, h]; fit(); const iw = Math.max(120, w - pad.l - pad.r), ih = Math.max(120, h - pad.t - pad.b), tall = iw / ih < 1.05, up = tall ? .86 : .77, back = tall ? .51 : .64;
        cam.clearViewOffset(); cam.aspect = iw / ih; cam.updateProjectionMatrix(); const ends = [[-6.2, 0, 6.2], [6.2, 0, 6.2], [-4.6, 0, 9.2], [4.6, 0, 9.2], [-6.2, TALL, -6.1], [6.2, TALL, -6.1]]; let c = 0;
        for (let d = 14; d < 100; d += .5) { // Step back until the whole house and garden fit, whatever shape the screen is.
          let p; for (let n = 0; n < 4; n++) { cam.position.set(0, d * up, c + d * back); cam.lookAt(0, 0, c); cam.updateMatrixWorld(); p = ends.map(e => project(...e)); c += (Math.max(...p.map(q => q[1])) + Math.min(...p.map(q => q[1])) - 100) * d * .004; }
          if (p.every(q => q[0] > .5 && q[0] < 99.5 && q[1] > .5 && q[1] < 99.5)) break;
        }
        cam.setViewOffset(iw, ih, -pad.l, -pad.t, w, h); cam.updateProjectionMatrix();
      },
      rect(i) { const [x, z] = mid(i), p = [[-1.9, -1.9], [1.9, -1.9], [-1.9, 1.9], [1.9, 1.9]].map(q => project(x + q[0], 0, z + q[1])), X = p.map(q => q[0]), Y = p.map(q => q[1]), l = Math.min(...X), t = Math.min(...Y); return { x: l, y: t, w: Math.max(...X) - l, h: Math.max(...Y) - t }; },
      thing(i) { const [x, z] = mid(i), a = project(x - 1.85, .1, z - .4), b = project(x + .0, .5, z - 1.7); return { x: a[0], y: b[1], w: b[0] - a[0], h: a[1] - b[1] }; },
      ghostAt(id) { const m = ghosts.get(id); return m ? project(m.position.x, m.position.y + 1.9 * m.scale.x, m.position.z) : null; },
      caller(k) { const x = GARDEN[k], a = project(x - .95, 0, 9.1), b = project(x + .95, 1.9, 8.1); return { x: a[0], y: b[1], w: b[0] - a[0], h: a[1] - b[1] }; },
      hover(room, object) { aim = { room, object }; },
      point(id, room) { const p = people.get(id); if (p) return project(p.position.x, 2.12, p.position.z); const q = spot(room, 0); return project(q[0], 2.12, q[1]); },
      event(e) {
        const p = e.id && people.get(e.id), x = e.ghost && ghosts.get(e.ghost);
        if (e.name === 'act') { glow[e.room] = 1; if (e.move === 'trick' || e.move === 'enter') { shake[e.room] = 1.4; const [a, b] = mid(e.room); burst(a - .95, 1.2, b - .9, 0x9fe0ff, 18); } if (x) x.userData.pop = 1; }
        if (e.name === 'fright' && p) { p.userData.jolt = .5; burst(p.position.x, 1.5, p.position.z, e.double ? 0xffcf5c : 0xbfe4ff, e.double ? 20 : 10); }
        if (e.name === 'hurt' || e.name === 'caught') { glow[e.room] = .6; if (x) burst(x.position.x, 1.4, x.position.z, 0xff6b5a, 22); } if (e.name === 'rescued' || e.name === 'freed') { const [a, b] = mid(e.room); burst(a, 1, b, 0xaef7ff, 40); }
        if ((e.name === 'fled' || e.name === 'lost' || e.name === 'taken') && p) { const m = p, c = Math.round(m.position.x / SIZE) * SIZE; people.delete(e.id); m.userData.path = e.name === 'fled' ? [[c, m.position.z], [0, 5], [0, 13]] : [[0, 6], [0, 13]]; m.userData.fast = e.name === 'fled' ? 11 : 4; m.userData.end = clock + 3.5; m.userData.scared = e.name === 'fled'; if (m.userData.bar) m.userData.bar.visible = false; runaways.push(m); }
      },
      // Portraits of everybody for the menus, taken once with a second small camera.
      portraits() {
        let r; try { r = new T.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true }); } catch (e) { return null; } r.setSize(176, 176, false); r.toneMapping = T.ACESFilmicToneMapping; r.toneMappingExposure = 1.25; const s = new T.Scene(), c = new T.PerspectiveCamera(24, 1, .1, 40), h = new T.HemisphereLight(0xdfe6ff, 0x5a4460, 2.3), k = new T.DirectionalLight(0xffdfb8, 2.8), b = new T.DirectionalLight(0x7fa8ff, 2.4); k.position.set(-3, 5, 6); b.position.set(4, 4, -5); s.add(h, k, b); const out = { ghost: {}, person: {}, object: {} };
        const snap = (m, y, d, up) => { s.add(m); c.position.set(0, y + (up || 0) * d, d); c.lookAt(0, y, 0); r.render(s, c); s.remove(m); return r.domElement.toDataURL('image/png'); };
        for (const id in S.CAST) { const m = M.ghost(id, S.CAST[id].type); m.userData.halo.visible = m.userData.floor.visible = false; m.userData.live(.4, false); m.userData.inner.rotation.set(-.06, -.12, 0); r.toneMappingExposure = 1.9; out.ghost[id] = snap(m, id === 'gloam' ? 1.12 : .98, id === 'gloam' || id === 'wick' ? 5.9 : 5.1, .12); }
        r.toneMappingExposure = 1.25; for (const f in S.KINDS) { const m = M.person(f, f); m.rotation.y = -.2; out.person[f] = snap(m, 1.16, 2.9, .12); } for (const o of S.OBJECTS) { const m = M.object[o](); m.rotation.y = -.42; out.object[o] = snap(m, o === 'bookcase' || o === 'clock' || o === 'portrait' || o === 'mirror' ? 1.1 : .75, o === 'clock' ? 6.4 : 5.8, .3); }
        r.dispose(); if (r.forceContextLoss) r.forceContextLoss(); return out;
      },
      update(g, dt, still) {
        clock += dt; pace(dt); const key = g.open.join(); if (key !== shellKey) { shellKey = key; build(g.open); decorKey.length = 0; }
        const m = MOOD[g.phase] || MOOD.night, k0 = first ? 1 : Math.min(1, dt * 2.5), wave = still ? 0 : 1; first = false; const airsOf = g.open.map((_, i) => mood(g, i)), to = (a, b) => a + (b - a) * k0;
        sky.color.lerp(tint.set(m[0]), k0); sky.groundColor.lerp(tint.set(m[1]), k0); sky.intensity = to(sky.intensity, m[2]); sun.color.lerp(tint.set(m[3]), k0); sun.intensity = to(sun.intensity, m[4]); lift = to(lift, m[6]); gl.toneMappingExposure = lift; sun.position.set(to(sun.position.x, m[7][0]), to(sun.position.y, m[7][1]), to(sun.position.z, m[7][2]));
        for (let i = 0; i < 9; i++) {
          const worst = g.people.reduce((n, p) => p.room === i ? Math.max(n, p.fear / p.nerve) : n, 0); // the lamp sinks as people near it grow afraid
          const l = lights[i], a = airsOf[i], lit = g.open[i] && !a.includes('dark') && !g.stripped[i], cold = a.includes('cold'), white = !!g.stripped[i], scare = glow[i] > .5 && wave ? .35 + .65 * Math.abs(Math.sin(clock * 21)) : 1, flick = wave ? .95 + .05 * Math.sin(clock * 6 + i * 2.1) * Math.sin(clock * 9.7 + i) : 1; l.userData.on = to(l.userData.on, lit ? m[5] * (1 - .55 * Math.min(1, worst)) : white ? .7 : 0);
          l.color.lerp(tint.set(white ? 0xdfe9ff : cold ? 0x9cc4ff : 0xffab5e), k0); l.intensity = l.userData.on * (cold ? 4.2 : 8.5) * flick * scare; const L = lamps[i]; if (L) { const b = l.userData.on * scare; L.userData.shade.color.copy(l.color).multiplyScalar(.12 + b * (cold ? .8 : 1.15)); L.userData.pool.material.opacity = b * (cold ? .07 : .22) * flick; L.userData.pool.material.color.copy(l.color); }
          glow[i] = Math.max(0, glow[i] - dt * 1.4); shake[i] = Math.max(0, shake[i] - dt); const on = aim.room === i ? .3 : 0; floors[i].emissive.setRGB(on * .8 + glow[i] * .03, on * .55 + glow[i] * .16, on * .12 + glow[i] * .3); const d = decor[i] && decor[i].userData.dust; if (d && wave) { d.rotation.y = clock * .05; d.position.y = Math.sin(clock * .5) * .08; }
          const o = things[i]; if (!o) continue; o.visible = g.objects[i]; o.userData.mark.material.opacity = (g.ghosts.some(q => q.room === i && q.into === 'thing' && !q.aboard) ? .95 : .6) + wave * Math.sin(clock * 1.8 + i) * .1; o.userData.twinkle.material.opacity = .7 + wave * Math.sin(clock * 2.3 + i * 1.3) * .3; o.userData.twinkle.position.y = wave * Math.sin(clock * .9 + i) * .12; o.userData.twinkle.rotation.y = wave * Math.sin(clock * .4 + i) * .3; const [x, z] = mid(i), k = still ? 0 : shake[i], haunted = g.ghosts.some(q => q.room === i && q.into === 'thing' && !q.aboard), alive = haunted && !still ? Math.sin(clock * 3 + i) * .03 : 0;
          o.position.set(x - .95 + Math.sin(clock * 45) * .07 * k, Math.min(.5, k * .5) + Math.abs(alive) * 2, z - (i === 3 ? 1.05 : 1.35)); o.rotation.z = Math.sin(clock * 30) * .09 * k + alive; o.scale.setScalar(1 + (still && shake[i] > 0 ? .12 : 0) + (aim.room === i && aim.object ? .18 : 0));
        }
        garden.userData.lanterns.forEach((f, i) => { f.scale.setScalar(wave ? 1 + Math.sin(clock * 8 + i) * .05 : 1); });
        const live = new Set(), slot = {};
        for (const p of g.people) {
          live.add(p.id); let q = people.get(p.id); const n = slot[p.room] = (slot[p.room] === undefined ? -1 : slot[p.room]) + 1, s = spot(p.room, n);
          if (!q) { q = M.person(p.kind, p.id); addBar(q); if (p.room > 5) { q.position.set(mid(p.room)[0], 0, 7); q.userData.path = [s]; } else q.position.set(s[0], 0, s[1]); q.userData.room = p.room; q.userData.n = n; q.userData.jolt = 0; people.set(p.id, q); scene.add(q); }
          const u = q.userData; if (u.room !== p.room) { const a = mid(u.room), b = mid(p.room); u.path = [[(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], s]; u.room = p.room; u.n = n; } else if (u.n !== n) { u.path = [s]; u.n = n; }
          let left = dt * 5, turn = 0; while (left > 0 && u.path.length) { const [x, z] = u.path[0], dx = x - q.position.x, dz = z - q.position.z, d = Math.hypot(dx, dz); if (d > .01) turn = Math.atan2(dx, dz); if (d <= left) { q.position.x = x; q.position.z = z; left -= d; u.path.shift(); } else { q.position.x += dx / d * left; q.position.z += dz / d * left; left = 0; } }
          let da = turn - q.rotation.y; while (da > PI) da -= PI * 2; while (da < -PI) da += PI * 2; q.rotation.y += da * Math.min(1, dt * 9);
          u.jolt = Math.max(0, (u.jolt || 0) - dt); const f = Math.max(0, Math.min(1, p.fear / p.nerve)); q.position.y = still ? 0 : u.path.length ? Math.abs(Math.sin(clock * 10)) * .1 : Math.sin(u.jolt * 20) * u.jolt * .7; q.rotation.z = u.path.length && wave ? Math.sin(clock * 10) * .05 : 0; u.mood(f, still ? 0 : u.jolt, wave ? clock : 0, p.carry >= 0);
          const w = Math.max(.001, f); u.fill.scale.x += (w - u.fill.scale.x) * Math.min(1, dt * 8); u.fill.position.x = -(1 - u.fill.scale.x) * .46; u.bar.visible = f > 0; u.bar.quaternion.copy(q.quaternion).invert().multiply(cam.quaternion);
          if (u.carry !== p.carry) { u.carry = p.carry; u.hold.clear(); if (p.carry >= 0) u.hold.add(M.object[S.OBJECTS[p.carry]]()); }
        }
        for (const [id, q] of people) if (!live.has(id)) { scene.remove(q); people.delete(id); }
        for (const q of runaways.slice()) { const u = q.userData; if (clock > u.end || !u.path.length) { scene.remove(q); runaways.splice(runaways.indexOf(q), 1); continue; } const [x, z] = u.path[0], dx = x - q.position.x, dz = z - q.position.z, d = Math.hypot(dx, dz), go = dt * u.fast; if (u.scared) u.mood(1, .5, clock, true); if (d <= go) u.path.shift(); else { q.position.x += dx / d * go; q.position.z += dz / d * go; q.rotation.y = Math.atan2(dx, dz); q.position.y = still ? 0 : Math.abs(Math.sin(clock * 16)) * .2; } }
        const seen = new Set(), beside = {};
        for (const x of g.ghosts) {
          if (x.room < 0) continue; seen.add(x.id); let q = ghosts.get(x.id); const [rx, rz] = mid(x.room), rider = x.caught || x.aboard || (x.into && x.into !== 'thing' ? x.into : null), on = rider && people.get(rider), thing = x.into === 'thing' && !on, n = on || thing ? 0 : (beside[x.room] = (beside[x.room] === undefined ? -1 : beside[x.room]) + 1);
          const tx = on ? on.position.x : thing ? rx - .95 : rx + (n ? 1.3 : .5), tz = on ? on.position.z - .1 : thing ? rz - 1.1 : rz - (n ? .55 : .35), ty = on ? 1.75 : thing ? 1.5 : .62;
          if (!q) { q = M.ghost(x.id, x.type); q.position.set(tx, ty, tz); q.scale.setScalar(.4); ghosts.set(x.id, q); scene.add(q); }
          const s = Math.min(1, dt * (on ? 14 : 5)), u = q.userData; u.pop = Math.max(0, (u.pop || 0) - dt * 1.8); q.position.x += (tx - q.position.x) * s; q.position.z += (tz - q.position.z) * s; q.position.y += (ty + wave * Math.sin(clock * 2 + rx) * .1 - q.position.y) * s;
          const big = (on || thing ? .58 : 1) * (1 + u.pop * (still ? .12 : .4)); q.scale.setScalar(q.scale.x + (big - q.scale.x) * Math.min(1, s * 1.6)); const spent = g.phase === 'night' && !x.act; u.set(x.caught ? .55 : x.hidden ? .32 : spent ? .66 : 1, 0); u.halo.material.opacity = (x.hidden || x.caught ? .06 : spent ? .16 : .34) + u.pop * .5; u.floor.visible = !on && !thing; u.floor.material.opacity = x.hidden ? .08 : spent ? .2 : .42; u.live(clock + rx, still);
        }
        for (const [id, q] of ghosts) if (!seen.has(id)) { scene.remove(q); ghosts.delete(id); }
        // The next ghosts to come stand in the garden as dark shapes, waiting for their rite.
        const next = g.phase === 'evening' ? S.openRites(g) : [];
        for (let k = 0; k < GARDEN.length; k++) {
          const id = next[k] || '', m0 = waiting[k]; if (m0 && m0.userData.name !== id) { scene.remove(m0); waiting[k] = null; }
          if (id && !waiting[k]) { const q = waiting[k] = M.ghost(id, S.CAST[id].type); q.userData.name = id; q.userData.set(.95, 1); q.userData.halo.material.opacity = .2; q.userData.floor.material.opacity = .22; q.scale.setScalar(.95); scene.add(q); }
          if (waiting[k]) { waiting[k].position.set(GARDEN[k], .3 + wave * Math.sin(clock * 1.6 + k * 2) * .1, 8.5); waiting[k].userData.live(clock + k * 3, still); }
        }
        for (const s of sparks.slice()) { s.t += dt; const a = s.p.geometry.attributes.position; for (let i = 0; i < s.v.length; i++) a.setXYZ(i, a.getX(i) + s.v[i][0] * dt, a.getY(i) + (s.v[i][1] - s.t * 4) * dt, a.getZ(i) + s.v[i][2] * dt); a.needsUpdate = true; s.p.material.opacity = Math.max(0, 1 - s.t * 1.3); if (s.t > .8) { scene.remove(s.p); s.p.geometry.dispose(); sparks.splice(sparks.indexOf(s), 1); } }
        mist.forEach((q, i) => { q.position.x = q.userData.x + wave * Math.sin(clock * .07 + i * 1.7) * 2.2; q.material.opacity = (g.phase === 'dawn' ? .16 : .1) * (1 + .3 * Math.sin(clock * .2 + i)); });
        const fa = flies.geometry.attributes.position; for (let i = 0; i < fa.count; i++) { const s = i * 12.9898, side = i % 2 ? 1 : -1; fa.setXYZ(i, i < 12 ? Math.sin(s) * 9 + wave * Math.sin(clock * .4 + i) * .6 : side * (7.6 + (i % 7)) + wave * Math.sin(clock * .3 + i) * .7, .25 + (i % 5) * .22 + wave * Math.sin(clock * .8 + s) * .2, i < 12 ? 7.4 + (i % 6) * .8 : -7 + (i * 1.31) % 15); } fa.needsUpdate = true; flies.material.opacity = g.phase === 'dawn' ? 0 : .65 + .35 * Math.sin(clock * 2);
        if (level > 0) composer.render(); else gl.render(scene, cam);
      }
    };
  };
})();

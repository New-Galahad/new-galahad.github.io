// The 3D dollhouse, seen from above. It only draws. Every shape is built here in code, with no model files.
(function () {
  'use strict';
  const C = { floor: [0x8a6a4a, 0x6f5a78], closed: 0x1d1a28, wall: 0x7d6f9e, top: 0xcfc2ea, wood: 0xa9744f, dark: 0x6d472f, cloth: 0x8a63c4, pale: 0xefe4d2, metal: 0x59606e, glass: 0xaee6ff, gold: 0xffcf5c, ghost: 0xc9f1ff, ink: 0x15222c, skin: 0xf0c8a0, coat: 0xe08a3c };
  const GARDEN = [-3.6, 0, 3.6], SIZE = 4, UP = 0.75, TALL = 2.1;

  window.View3D = function (canvas, S) {
    const T = window.THREE; if (!T) return null;
    let gl; try { gl = new T.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'low-power' }); } catch (e) { return null; }
    gl.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    const scene = new T.Scene(), cam = new T.PerspectiveCamera(30, 1, 1, 90);
    gl.shadowMap.enabled = true;
    const sky = new T.HemisphereLight(0xffffff, 0x4a3f78, 2), sun = new T.DirectionalLight(0xffffff, 2); sun.position.set(-7, 13, 6); scene.add(sky, sun);
    sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); Object.assign(sun.shadow.camera, { left: -10, right: 10, top: 10, bottom: -10, near: 1, far: 40 }); sun.shadow.bias = -.002; sun.shadow.normalBias = .03;
    // Moonlight by night, lamplight between nights, and almost nothing when the lights go out.
    const MOOD = { night: [0x7f86d8, 1.7, 0xaebcff, 1.9, .8], day: [0xffe9cf, 2, 0xffd9a0, 2.4, .25], dark: [0x3c4290, .8, 0x6a78d8, .5, 0], dawn: [0xffc9a8, 2.1, 0xffb070, 3, .1] }, tint = new T.Color();

    const mats = {}, mat = c => mats[c] || (mats[c] = new T.MeshLambertMaterial({ color: c }));
    const mesh = (geo, c, x, y, z, parent) => { const m = new T.Mesh(geo, typeof c === 'number' ? mat(c) : c); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; parent.add(m); return m; };
    // A soft pool of light on the floor, drawn as a fan that fades to nothing at the rim.
    const pool = (r, c) => {
      const pos = [], col = [], k = new T.Color(c), at = [0, .2, .4, .6, .8, 1], lit = q => (1 - q) * (1 - q), put = (q, a) => { pos.push(Math.cos(a) * q * r, Math.sin(a) * q * r, 0); col.push(k.r * lit(q), k.g * lit(q), k.b * lit(q)); };
      for (let i = 0; i < 5; i++) for (let n = 0; n < 28; n++) { const a = n / 28 * Math.PI * 2, b = (n + 1) / 28 * Math.PI * 2, u = at[i], w = at[i + 1]; put(u, a); put(w, a); put(w, b); put(u, a); put(w, b); put(u, b); }
      const geo = new T.CircleGeometry(r, 3); geo.setIndex(null); geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); geo.setAttribute('color', new T.Float32BufferAttribute(col, 3)); geo.deleteAttribute('normal'); geo.deleteAttribute('uv');
      const m = new T.Mesh(geo, new T.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: T.AdditiveBlending, depthWrite: false })); m.rotation.x = -Math.PI / 2; return m;
    };
    const box = (p, w, h, d, c, x, y, z) => mesh(new T.BoxGeometry(w, h, d), c, x, y, z, p);
    const tube = (p, r1, r2, h, c, x, y, z, n) => mesh(new T.CylinderGeometry(r1, r2, h, n || 16), c, x, y, z, p);
    const ball = (p, r, c, x, y, z) => mesh(new T.SphereGeometry(r, 14, 10), c, x, y, z, p);
    const mid = i => [(i % 3 - 1) * SIZE, (Math.floor(i / 3) - 1) * SIZE];

    const make = {
      dollhouse(g) { box(g, 1.3, .9, .9, C.pale, 0, .45, 0); const r = tube(g, 0, 1.05, .7, C.cloth, 0, 1.25, 0, 4); r.rotation.y = Math.PI / 4; [-.35, .35].forEach(x => box(g, .25, .3, .05, C.gold, x, .5, .47)); box(g, .22, .4, .05, C.dark, 0, .2, .47); },
      bookcase(g) { box(g, 1.7, 1.9, .45, C.dark, 0, .95, 0); for (let r = 0; r < 3; r++) for (let i = 0; i < 7; i++) box(g, .16, .4, .2, [C.cloth, C.gold, C.coat, C.glass, C.pale][(i * 3 + r) % 5], -.62 + i * .205, .4 + r * .58, .2); },
      trunk(g) { box(g, 1.5, .6, .9, C.wood, 0, .3, 0); const l = tube(g, .45, .45, 1.5, C.dark, 0, .6, 0); l.rotation.z = Math.PI / 2; box(g, .2, .25, .08, C.gold, 0, .55, .47); },
      bed(g) { box(g, 1.4, .4, 2, C.wood, 0, .2, .1); box(g, 1.3, .25, 1.35, C.cloth, 0, .5, .4); box(g, 1.1, .25, .45, C.pale, 0, .5, -.55); box(g, 1.4, 1, .15, C.dark, 0, .5, -.9); },
      mirror(g) { const f = tube(g, .62, .62, .12, C.gold, 0, 1.1, 0, 28), m = tube(g, .5, .5, .14, C.glass, 0, 1.1, .01, 28); [f, m].forEach(o => { o.rotation.x = Math.PI / 2 - .35; o.scale.z = 1.35; }); box(g, .9, .1, .5, C.dark, 0, .05, 0); },
      clock(g) { box(g, .75, 1.9, .55, C.wood, 0, .95, 0); const f = tube(g, .29, .29, .08, C.pale, 0, 1.5, .29, 20); f.rotation.x = Math.PI / 2; box(g, .05, .22, .03, C.ink, 0, 1.58, .35); box(g, .16, .05, .03, C.ink, .06, 1.49, .35); ball(g, .13, C.gold, 0, .65, .28); },
      stove(g) { box(g, 1.4, .95, 1.1, C.metal, 0, .47, 0); [[-.35, -.25], [.35, -.25], [-.35, .27], [.35, .27]].forEach(([x, z]) => tube(g, .22, .22, .06, C.ink, x, .97, z)); box(g, .9, .4, .05, C.gold, 0, .42, .56); },
      portrait(g) { const p = new T.Group(); box(p, 1.2, 1.5, .1, C.gold, 0, 0, 0); box(p, .95, 1.25, .12, C.cloth, 0, 0, .01); ball(p, .22, C.skin, 0, .18, .05); tube(p, .15, .4, .5, C.ink, 0, -.35, .05); p.position.set(0, 1, -.3); p.rotation.x = -.35; g.add(p); },
      piano(g) { box(g, 1.7, .95, .8, C.dark, 0, .47, -.1); box(g, 1.6, .1, .4, C.pale, 0, .72, .42); for (let i = 0; i < 7; i++) box(g, .07, .06, .22, C.ink, -.65 + i * .215, .79, .34); box(g, .8, .3, .35, C.wood, 0, .15, .95); }
    };
    function ghost(type) {
      const g = new T.Group(), m = new T.MeshLambertMaterial({ color: C.ghost, emissive: 0x3b7ea0, emissiveIntensity: .8, transparent: true, opacity: .88 });
      const eye = (x, y, z, r) => ball(g, r || .09, C.ink, x, y, z);
      if (type === 'murmur') { ball(g, .5, m, 0, .5, 0); tube(g, .5, .62, .8, m, 0, .1, 0); eye(-.18, .6, .44); eye(.18, .6, .44); eye(0, .38, .47, .06); }
      if (type === 'knocker') { box(g, 1, 1.2, .8, m, 0, .3, 0); eye(-.22, .55, .4, .11); eye(.22, .55, .4, .11); box(g, .45, .12, .08, C.ink, 0, .2, .41); ball(g, .24, m, -.7, .3, .3); ball(g, .24, m, .7, .3, .3); }
      if (type === 'chill') { mesh(new T.ConeGeometry(.6, 1.7, 7), m, 0, .5, 0, g); eye(-.15, .45, .4); eye(.15, .45, .4); [-.5, .5].forEach(x => mesh(new T.OctahedronGeometry(.17), m, x, .95, 0, g)); }
      if (type === 'shade') { m.color.set(0x9a8cff); m.emissive.set(0x3b2aa0); tube(g, .3, .7, 1.7, m, 0, .4, 0, 7); ball(g, .42, m, 0, 1.3, 0); [-.16, .16].forEach(x => { const e = box(g, .2, .07, .06, 0xfff2a8, x, 1.36, .4); e.rotation.z = x > 0 ? .5 : -.5; }); [-.75, .75].forEach(x => { const a = tube(g, .06, .16, .9, m, x, .75, .15, 6); a.rotation.z = x > 0 ? -.9 : .9; }); }
      const halo = pool(1.5, 0x4fb4e8); halo.position.y = -.7; g.add(halo); g.children.forEach(o => { o.castShadow = false; }); g.userData = { mat: m, halo }; return g;
    }
    function person(kind) {
      const g = new T.Group(); tube(g, .24, .4, .85, kind === 'mover' ? C.coat : kind === 'sceptic' ? 0x3f8f6b : 0xd8d2c4, 0, .42, 0); ball(g, .27, C.skin, 0, 1.05, 0);
      if (kind === 'mover') { tube(g, .3, .3, .16, 0x2d5fa8, 0, 1.24, 0); box(g, .4, .05, .3, 0x2d5fa8, 0, 1.18, .28); }
      if (kind === 'sceptic') { [-.13, .13].forEach(x => { const r = mesh(new T.TorusGeometry(.1, .03, 6, 14), C.ink, x, 1.07, .26, g); r.rotation.x = -.2; }); box(g, .3, .38, .06, C.pale, .38, .6, .2); }
      if (kind === 'cleanser') { mesh(new T.ConeGeometry(.3, .65, 12), 0xd8d2c4, 0, 1.5, 0, g); tube(g, .05, .16, .22, C.gold, .42, .6, .2); }
      const bar = new T.Group(); mesh(new T.PlaneGeometry(1.06, .2), new T.MeshBasicMaterial({ color: 0x0b0910, depthTest: false, transparent: true }), 0, 0, 0, bar);
      const fill = mesh(new T.PlaneGeometry(1, .13), new T.MeshBasicMaterial({ color: 0xff7a6b, depthTest: false, transparent: true }), 0, 0, .01, bar); bar.children.forEach((o, i) => { o.renderOrder = 10 + i; o.castShadow = false; }); bar.position.y = 2; bar.quaternion.copy(cam.quaternion); g.add(bar);
      const spark = mesh(new T.OctahedronGeometry(.26), new T.MeshBasicMaterial({ color: C.gold, depthTest: false, transparent: true }), 0, 2.55, 0, g); spark.renderOrder = 12; spark.visible = spark.castShadow = false;
      const anger = new T.Group(); [0, Math.PI / 4, Math.PI / 2, -Math.PI / 4].forEach(a => { const b = box(anger, .62, .13, .06, new T.MeshBasicMaterial({ color: 0xff5a48, depthTest: false, transparent: true }), 0, 2.6, 0); b.rotation.z = a; b.renderOrder = 12; b.castShadow = false; }); anger.visible = false; g.add(anger);
      const hold = new T.Group(); hold.position.set(0, 1.45, .1); hold.scale.setScalar(.5); g.add(hold);
      g.userData = { fill, spark, anger, hold, bar, path: [] }; return g;
    }

    let shell = null, shellKey = ''; const things = [], floors = [], lamps = [], ghosts = new Map(), people = new Map(), wisps = new Map(), shake = new Array(9).fill(0), glow = new Array(9).fill(0);
    function build(open) {
      if (shell) scene.remove(shell); shell = new T.Group(); scene.add(shell); lamps.length = 0;
      box(shell, 60, .1, 60, 0x223028, 0, -.26, 0); box(shell, 1.7, .06, 5, 0x6f6a78, 0, -.18, 8.6);
      for (const [x, z, h] of [[-2.2, 7, .6], [-5.3, 7.1, .5], [2.2, 7, .65], [5.4, 7, .45]]) { box(shell, .6, h, .18, 0x7a7f92, x, h / 2 - .2, z); const t = tube(shell, .3, .3, .18, 0x7a7f92, x, h - .2, z); t.rotation.x = Math.PI / 2; }
      for (let i = 0; i < 9; i++) {
        const [x, z] = mid(i), f = new T.MeshLambertMaterial({ color: open[i] ? C.floor[i % 2] : C.closed }); floors[i] = f; box(shell, SIZE, .2, SIZE, f, x, -.1, z);
        if (open[i]) { const g = new T.Group(); make[S.OBJECTS[i]](g); g.position.set(x - .95, 0, z - .95); shell.add(g); things[i] = g; box(shell, 2.3, .03, 1.3, [0x9c3f55, 0x33698a, 0x4f7a4a][(i * 2 + 1) % 3], x + .3, .015, z + .75); const l = pool(2.3, 0xff9a45); l.position.set(x - .1, .05, z); shell.add(l); lamps.push(l); }
        else { things[i] = null; [-.6, .6].forEach(a => { const b = box(shell, 4, .12, .4, 0x5c4438, x, .55, z); b.rotation.y = a; }); }
      }
      const slab = (w, h, d, x, z) => { box(shell, w, h, d, C.wall, x, h / 2, z); box(shell, w + .04, .07, d + .04, C.top, x, h + .035, z); };
      const wall = (x, z, across, door, h) => { const L = door ? 1.3 : SIZE + .2, at = door ? [-1.45, 1.45] : [0]; at.forEach(o => across ? slab(L, h, .18, x + o, z) : slab(.18, h, L, x, z + o)); };
      for (let i = 0; i < 9; i++) {
        const [x, z] = mid(i), c = i % 3, r = Math.floor(i / 3);
        wall(x, z - 2, true, r > 0 && open[i] && open[i - 3], r ? UP : TALL); wall(x - 2, z, false, c > 0 && open[i] && open[i - 1], c ? UP : 1.2);
        if (c === 2) wall(x + 2, z, false, false, 1.2); if (r === 2) wall(x, z + 2, true, i === S.DOOR, .35);
        if (!r) for (const o of [-.75, .75]) { box(shell, .8, 1.1, .1, 0x3a2f52, x + o, 1.3, z - 1.9); mesh(new T.PlaneGeometry(.62, .92), new T.MeshBasicMaterial({ color: 0x9fb4ff }), x + o, 1.3, z - 1.83, shell); box(shell, .05, .92, .04, 0x3a2f52, x + o, 1.3, z - 1.81); box(shell, .62, .05, .04, 0x3a2f52, x + o, 1.3, z - 1.81); }
      }
      box(shell, 1.5, .06, 1, C.gold, 0, .03, 6.4);
    }
    const spot = (room, id) => { const [x, z] = mid(room); return [x - 1.15 + ((id * 7) % 4) * .78, z + .65 + ((id * 5) % 3) * .4]; };
    const v = new T.Vector3();
    function project(x, y, z) { v.set(x, y, z).project(cam); return [(v.x + 1) * 50, (1 - v.y) * 50]; }
    let clock = 0, first = true, aim = { room: -1, object: false }; const waiting = [];

    return {
      // The picture fills the screen. pad is how much of each side the controls cover, so the house sits in the clear part.
      resize(w, h, pad) {
        gl.setSize(w, h, false); const iw = Math.max(120, w - pad.l - pad.r), ih = Math.max(120, h - pad.t - pad.b), tall = iw / ih < 1.05, up = tall ? .88 : .78, back = tall ? .48 : .63;
        cam.clearViewOffset(); cam.aspect = iw / ih; cam.updateProjectionMatrix(); const ends = [[-6.2, 0, 6.2], [6.2, 0, 6.2], [-4.6, 0, 9.2], [4.6, 0, 9.2], [-6.2, TALL, -6.1], [6.2, TALL, -6.1]]; let mid = 0;
        for (let d = 14; d < 90; d += .5) { // Step back until the whole house and garden fit, whatever shape the screen is.
          let p; for (let n = 0; n < 4; n++) { cam.position.set(0, d * up, mid + d * back); cam.lookAt(0, 0, mid); cam.updateMatrixWorld(); p = ends.map(e => project(...e)); mid += (Math.max(...p.map(q => q[1])) + Math.min(...p.map(q => q[1])) - 100) * d * .004; }
          if (p.every(q => q[0] > .5 && q[0] < 99.5 && q[1] > .5 && q[1] < 99.5)) break;
        }
        cam.setViewOffset(iw, ih, -pad.l, -pad.t, w, h); cam.updateProjectionMatrix();
      },
      rect(i) { const [x, z] = mid(i), p = [[-1.9, -1.9], [1.9, -1.9], [-1.9, 1.9], [1.9, 1.9]].map(q => project(x + q[0], 0, z + q[1])), X = p.map(q => q[0]), Y = p.map(q => q[1]), l = Math.min(...X), t = Math.min(...Y); return { x: l, y: t, w: Math.max(...X) - l, h: Math.max(...Y) - t }; },
      thing(i) { const [x, z] = mid(i), a = project(x - 1.85, .1, z + .05), b = project(x + .1, .9, z - 1.8); return { x: a[0], y: b[1], w: b[0] - a[0], h: a[1] - b[1] }; },
      caller(k) { const x = GARDEN[k], a = project(x - .95, 0, 9.1), b = project(x + .95, 1.9, 8.1); return { x: a[0], y: b[1], w: b[0] - a[0], h: a[1] - b[1] }; },
      hover(room, object) { aim = { room, object }; },
      point(room, id) { const p = people.get(id); if (p) return project(p.position.x, 2.4, p.position.z); const s = spot(room, id || 0); return project(s[0], 2.4, s[1]); },
      event(e) { if (e.name === 'haunt') glow[e.room] = 1; if (e.name === 'possess') { shake[e.room] = 1.6; glow[e.room] = 1; } if (e.name === 'taken') glow[e.room] = .5; if (e.name === 'moved') shake[e.room] = .9; if (e.name === 'found' || e.name === 'argued') glow[e.room] = .8; if (e.name === 'shaken') { const m = people.get(e.id); if (m) m.userData.rattle = 1; } },
      update(g, dt, still) {
        clock += dt; const key = g.open.join(); if (key !== shellKey) { shellKey = key; build(g.open); }
        const m = MOOD[g.phase !== 'night' ? 'day' : g.dark > 0 ? 'dark' : g.sunrise ? 'dawn' : 'night'], k0 = first ? 1 : Math.min(1, dt * 4); first = false;
        sky.color.lerp(tint.set(m[0]), k0); sky.intensity += (m[1] - sky.intensity) * k0; sun.color.lerp(tint.set(m[2]), k0); sun.intensity += (m[3] - sun.intensity) * k0;
        lamps.forEach((l, i) => { const want = m[4] * (still ? 1 : .92 + .08 * Math.sin(clock * 7 + i * 2)); l.material.opacity += (want - l.material.opacity) * k0; });
        for (let i = 0; i < 9; i++) {
          glow[i] = Math.max(0, glow[i] - dt * 1.8); shake[i] = Math.max(0, shake[i] - dt); const on = aim.room === i ? .55 : 0; floors[i].emissive.setRGB(glow[i] * .15 + on * .7, glow[i] * .45 + on * .5, glow[i] * .7 + on * .1);
          const o = things[i]; if (!o) continue; o.visible = g.objects[i];
          const [x, z] = mid(i), k = still ? 0 : shake[i]; o.position.set(x - .95 + Math.sin(clock * 45) * .07 * k, Math.min(.5, k * .5), z - .95); o.rotation.z = Math.sin(clock * 30) * .09 * k; const turn = g.moved[i] ? Math.PI : 0; o.rotation.y += (turn - o.rotation.y) * (still ? 1 : Math.min(1, dt * 6)); o.scale.setScalar(1 + (still && shake[i] > 0 ? .12 : 0) + (aim.room === i && aim.object ? .22 : 0));
        }
        const seen = new Set();
        for (const x of g.ghosts) {
          if (x.room < 0) continue; seen.add(x.id); let m = ghosts.get(x.id); const [rx, rz] = mid(x.room), inside = x.busy > 0;
          const by = x.ride && g.people.find(p => p.carry === x.room), on = by && people.get(by.id), tx = on ? on.position.x : rx + (inside ? -.95 : 1.05), tz = on ? on.position.z : rz + (inside ? -.95 : -.6);
          if (!m) { m = ghost(x.type); m.position.set(tx, .8, tz); ghosts.set(x.id, m); scene.add(m); }
          const s = Math.min(1, dt * (on ? 14 : inside ? 9 : 4)); m.position.x += (tx - m.position.x) * s; m.position.z += (tz - m.position.z) * s; m.position.y = (on ? 2.5 : .75) + (still ? 0 : Math.sin(clock * 2 + x.id) * .12);
          const big = on ? .5 : (inside ? .25 : 1 + glow[x.room] * .35) * (x.quiet ? .6 : 1); m.scale.setScalar(m.scale.x + (big - m.scale.x) * s); const rest = g.phase === 'night' && x.wait > 0; m.userData.mat.opacity = on ? .95 : x.quiet ? .25 : rest ? .5 : .92; m.userData.halo.material.opacity = x.quiet ? .1 : rest ? .35 : 1;
        }
        for (const [id, m] of ghosts) if (!seen.has(id)) { scene.remove(m); ghosts.delete(id); }
        // Ghosts who would like to move in float in the garden between nights.
        for (let k = 0; k < GARDEN.length; k++) {
          const c = g.phase === 'home' || g.phase === 'day' ? g.callers[k] : null, name = c ? c.type + c.name : ''; let m = waiting[k];
          if (m && m.userData.name !== name) { scene.remove(m); m = waiting[k] = null; }
          if (c && !m) { m = waiting[k] = ghost(c.type); m.userData.name = name; m.scale.setScalar(.85); scene.add(m); }
          if (m) m.position.set(GARDEN[k], .75 + (still ? 0 : Math.sin(clock * 1.6 + k * 2) * .12), 8.5);
        }
        const live = new Set();
        for (const p of g.people) {
          live.add(p.id); let m = people.get(p.id); const s = spot(p.room, p.id);
          if (!m) { m = person(p.kind); m.position.set(0, 0, 7); m.userData.room = p.room; m.userData.path = [[0, 6], s]; people.set(p.id, m); scene.add(m); }
          const u = m.userData; if (u.room !== p.room) { const a = mid(u.room), b = mid(p.room); u.path = [[(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], s]; u.room = p.room; }
          if ((p.state === 'flee' || p.state === 'leave') && p.room === S.DOOR && p.target === S.DOOR && p.move > .9 && !u.out) { u.out = true; u.path = [[0, 6], [0, 7.5]]; }
          let left = dt * (p.state === 'flee' ? 7 : 3.6); if (p.stun > 0) left = 0;
          while (left > 0 && u.path.length) { const [x, z] = u.path[0], dx = x - m.position.x, dz = z - m.position.z, d = Math.hypot(dx, dz); if (d <= left) { m.position.x = x; m.position.z = z; left -= d; u.path.shift(); } else { m.position.x += dx / d * left; m.position.z += dz / d * left; m.rotation.y = Math.atan2(dx, dz); left = 0; } }
          m.position.y = !still && u.path.length && p.stun <= 0 ? Math.abs(Math.sin(clock * (p.state === 'flee' ? 18 : 9))) * .12 : 0;
          const f = Math.max(.001, p.fear / p.nerve); u.fill.scale.x = f; u.fill.position.x = -(1 - f) / 2; u.bar.rotation.set(0, 0, 0); u.bar.quaternion.copy(m.quaternion).invert().multiply(cam.quaternion);
          const cross = g.argue && g.argue.ids.includes(p.id); u.anger.visible = !!cross; if (cross && !still) u.anger.position.x = Math.sin(clock * 11 + p.id) * .12; u.rattle = Math.max(0, (u.rattle || 0) - dt); u.hold.rotation.z = still ? 0 : Math.sin(clock * 40) * .35 * u.rattle; u.hold.position.y = 1.45 + (still ? 0 : u.rattle * .3); u.spark.visible = p.moment > 0 && p.state !== 'flee'; if (!still) u.spark.rotation.y = clock * 4;
          const want = p.carry; if (u.carry !== want) { u.carry = want; u.hold.clear(); if (want >= 0) make[S.OBJECTS[want]](u.hold); }
        }
        for (const [id, m] of people) if (!live.has(id)) { scene.remove(m); people.delete(id); }
        const w2 = new Set(); for (const w of g.wisps) { w2.add(w.room); let m = wisps.get(w.room); if (!m) { m = mesh(new T.IcosahedronGeometry(.3), new T.MeshBasicMaterial({ color: 0x9dffb0 }), 0, 0, 0, scene); wisps.set(w.room, m); } const [x, z] = mid(w.room); m.position.set(x + 1.3, 1 + (still ? 0 : Math.sin(clock * 3) * .25), z + .3); if (!still) m.rotation.y = clock * 2; }
        for (const [r, m] of wisps) if (!w2.has(r)) { scene.remove(m); wisps.delete(r); }
        gl.render(scene, cam);
      }
    };
  };
})();

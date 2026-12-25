// The haunted house on the screen. It only draws. The rules never need it.
// The house is a set of pictures path traced from the Blender model in art/: one lit by the moon, one by the lamps. They are added
// together here, room by room, so a lamp can sink, freeze or go out. People and ghosts are live 3D, seen by the very same camera.
(function () {
  'use strict';
  // Where people and ghosts stand in each room, in metres: [across, away from the player].
  const STAND = {
    kitchen: [[-4.3, 1.2], [-3.4, 1.5], [-5.0, .8], [-6.3, .8]], hall: [[-.7, 1.1], [1.6, 1.0], [-1.8, 1.3], [2.4, 1.3], [.4, .7]], parlour: [[4.0, 1.2], [6.2, 1.0], [4.7, .7], [7.1, .9]], landing: [[.9, 1.2], [-1.4, 1.2], [1.5, 1.6], [-.3, .9]], bedroom: [[-3.8, 1.2], [-3.2, 1.6], [-4.4, .8], [-6.0, .6]], bathroom: [[-4.0, 1.1], [-4.9, .9], [-3.7, 1.6], [-5.3, .7]], library: [[3.9, 1.1], [4.8, 1.2], [3.3, .7], [2.6, .9]],
    nursery: [[-1.9, 1.1], [-1.0, 1.2], [-2.7, 1.2], [-1.4, .7]], study: [[.7, 1.1], [1.6, 1.2], [2.5, 1.0], [1.1, .6]], cellar: [[-3.0, 1.1], [-5.0, 1.0], [-2.4, 1.5], [-5.6, 1.0]], attic: [[-.7, 1.1], [.5, 1.2], [-1.7, 1.2], [1.4, 1.0]], tower: [[5.3, 1.0], [5.8, .6], [7.6, 1.0], [5.1, 1.5]], well: [[-.5, 1.0], [1.7, .9], [.6, .5], [-.1, .6]], red: [[3.8, .8], [4.9, .8], [4.35, .45], [3.7, .5]]
  };
  const PERCH = { kitchen: [[-3.3, 1.9], [-6.2, 1.8]], hall: [[-1.5, 1.8], [2.3, 2.1]], parlour: [[4.3, 1.9], [7.0, 1.7]], landing: [[1.2, 2.0], [-1.9, 1.8]], bedroom: [[-3.9, 1.9], [-5.6, .8]], bathroom: [[-3.9, 1.7], [-5.1, 1.1]], library: [[4.2, 1.8], [2.8, 1.6]], nursery: [[-2.4, 1.7], [-.9, 1.6]], study: [[1.7, 1.6], [.4, 1.7]], cellar: [[-3.4, 1.8], [-5.1, 1.5]], attic: [[-.1, 1.8], [-1.8, 1.8]], tower: [[5.6, 1.5], [7.5, 1.2]], well: [[1.7, 1.6], [-.4, 1.5]], red: [[4.35, 1.8], [3.75, 1.2]] };
  // How feet get from one room to the next: doors, and stairs that are really there in the model.
  const line = (n, f) => Array.from({ length: n + 1 }, (_, i) => f(i / n)), TAU = Math.PI * 2;
  const LINK = {
    'kitchen hall': [[-2.7, 1.45, 0]], 'hall parlour': [[3.17, 1.5, 0]], 'bedroom landing': [[-2.7, 1.45, 3.2]], 'landing library': [[2.1, 1.45, 3.2]], 'bathroom nursery': [[-3.25, 1.45, 6.1]], 'nursery study': [[-.22, 1.45, 6.1]], 'study red': [[3.22, 1.35, 6.1]], 'cellar well': [[-1.6, 1.5, -2.95], [-.9, 1.4, -4.05]],
    'hall landing': [[.9, 1.5, 0], ...line(12, k => [.55 - 2.55 * Math.pow(k, .92), 1.75 + 1.25 * Math.pow(Math.min(1, k * 2.1), .8), 3.2 * k]), [-2.4, 2.9, 3.2], [-2.45, 2.1, 3.2]],
    'kitchen cellar': [[-6.5, 2.0, 0], ...line(10, k => [-6.4 + 3.05 * k, 2.8, -2.95 * k]), [-3.1, 2.0, -2.95]], 'bedroom bathroom': [[-2.95, 2.4, 3.2], ...line(10, k => [-2.95 - .95 * k, 2.62, 3.2 + 2.9 * k]), [-4.5, 2.4, 6.1]],
    'landing nursery': [[-.2, 2.2, 3.2], ...line(10, k => [-.4 - 1.5 * k, 2.5, 3.2 + 2.9 * k]), [-2.6, 2.4, 6.1]], 'landing study': [[-.3, 2.2, 3.2], ...line(10, k => [-.2 + 1.52 * k, 2.5, 3.2 + 2.9 * k]), [2.0, 2.4, 6.1]],
    'nursery attic': [[-.88, 2.1, 6.1], ...line(6, k => [-.88, 2.25 + .35 * k, 6.1 + 2.75 * k]), [-.88, 1.9, 8.85]], 'library tower': [[5.65, .85, 3.2], ...line(34, k => [6.75 + .48 * Math.cos(3.5 + 2.75 * TAU * k), .78 + .48 * Math.sin(3.5 + 2.75 * TAU * k), 3.2 + 5.85 * k]), [6.0, 1.7, 9.05]]
  };
  const DOORSTEP = [1.35, 3.45, 0], CALLERS = [[1.55, 1.4, 10.65], [-2.7, 1.4, 10.55], [-6.35, 1.4, 7.75]];
  const TINT = { ash: 0x9cc4ff, thimble: 0xd6c4ff, moth: 0xe2d8ff, juniper: 0x9ff0d8, wick: 0xffe0b0, fern: 0xb4f5bc, velvet: 0xffb8dc, gloam: 0xa8b8ff, glim: 0xb4ffe4, cinder: 0x9a96b4, biscuit: 0x9db4e8, tatter: 0xb0cade };
  const PAWS = { cinder: 1, biscuit: 1 }, LIGHT = { cinder: [1.25, .62, .2], glim: [.6, 1.25, .95] }; // two of them stand on the floor; two of them shine in their own colour
  const BUILD = { dev: 'm', billie: 'f', sol: 'm', ozzy: 'f', robin: 'm', ines: 'f', kit: 'm', brook: 'f', dale: 'm', tatum: 'f', rook: 'm', vesper: 'f', max: 'm', marta: 'f', odile: 'f', juno: 'm' };
  const SKIN = [0xe3b08c, 0x8a5638, 0xc98f66, 0x5c3826, 0xd9a27c, 0xa8704a], HAIR = [0x3a2418, 0x15100f, 0x8a4a26, 0x6b4a2c, 0xb08a52, 0x2a1c18];

  // ---- Shaders
  const COMMON = `
    uniform sampler2D tDepth,tId; uniform vec4 uHouse; uniform vec3 uEye,uRight,uUp,uBack; uniform float uD;
    float lum(vec3 c){ return dot(c,vec3(.25,.6,.15)); }
    vec2 seen(vec3 p){ vec3 d=p-uEye; float z=-dot(d,uBack); return vec2(dot(d,uRight),dot(d,uUp))/z*uD; }
    vec2 inHouse(vec2 m){ return vec2((m.x-uHouse.x)/(uHouse.y-uHouse.x),(m.y-uHouse.z)/(uHouse.w-uHouse.z)); }
    float away(vec2 m){ return texture2D(tDepth,inHouse(m)).r*5.5-.5; }
    vec3 unlight(vec3 c,float top){ return pow(c,vec3(2.2))*top; }`;
  const FLAT_VERT = 'varying vec2 vM; varying vec2 vUv; void main(){ vUv=uv; vec4 w=modelMatrix*vec4(position,1.); vM=(inverse(BOARD)*w).xy; gl_Position=projectionMatrix*viewMatrix*w; }'.replace('void main', 'uniform mat4 BOARD; void main');
  // One picture of the house, or a piece of one, lit by the state of the room it is in.
  const HOUSE_FRAG = COMMON + `
    uniform sampler2D tMoon,tLamp,tShut,tAir; uniform vec4 A[16],B[16],G[8]; uniform vec3 GC[8]; uniform float GR[8]; uniform vec3 uMoonC,uLampC; uniform float uTime,uCut; uniform vec4 uRect,uRectL; varying vec2 vM,vUv;
    int room(ivec2 q){ return int(texelFetch(tId,clamp(q,ivec2(0),textureSize(tId,0)-1),0).r*255.+.5); }
    float n2(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); vec4 h=fract(sin(vec4(dot(i,vec2(127.1,311.7)),dot(i+vec2(1,0),vec2(127.1,311.7)),dot(i+vec2(0,1),vec2(127.1,311.7)),dot(i+1.,vec2(127.1,311.7))))*43758.5); return mix(mix(h.x,h.y,f.x),mix(h.z,h.w,f.x),f.y); }
    void main(){
      vec2 h=inHouse(vM); vec4 mt=texture2D(tMoon,uRect.xy+vUv*uRect.zw), lt=texture2D(tLamp,uRectL.xy+vUv*uRectL.zw);
      vec3 m=unlight(mt.rgb,1.6), l=unlight(lt.rgb,6.); float alpha=1.; if(uCut>.5) alpha=mt.a;
      vec2 q=h*vec2(textureSize(tId,0))-.5; ivec2 i=ivec2(floor(q)); vec2 f=fract(q); int a00=room(i),a10=room(i+ivec2(1,0)),a01=room(i+ivec2(0,1)),a11=room(i+ivec2(1,1));
      vec4 a=mix(mix(A[a00],A[a10],f.x),mix(A[a01],A[a11],f.x),f.y), b=mix(mix(B[a00],B[a10],f.x),mix(B[a01],B[a11],f.x),f.y);
      vec3 air=texture2D(tAir,h).rgb; vec3 M=m*uMoonC, L=l*uLampC*a.x; L=mix(L,vec3(lum(L))*vec3(.6,.88,1.3),a.y*.75); vec3 c=M*(1.+.25*a.y)+L;
      c+=smoothstep(.12,.95,air.r)*a.y*vec3(.55,.78,1.)*(lum(M)*1.1+lum(L)*.45+.012);
      float wet=air.g*a.z*(1.-uCut); if(wet>.01){ float rip=n2(vM*vec2(5.,16.)+vec2(uTime*.25,uTime*.6))*n2(vM*vec2(9.,30.)-vec2(uTime*.2,uTime*.5)); c=mix(c,c*.32+vec3(.10,.17,.19)*(lum(c)*2.2+.02)+vec3(.8,.95,1.)*pow(rip,3.)*(lum(c)*5.+.02),wet*.92); }
      c=mix(c,vec3(1.,.95,.88)*(lum(c)*1.5+.012),air.b*a.w*.8*(1.-uCut)); c=mix(c,vec3(1.,.9,.78)*lum(c)*1.05,a.w*.22);
      c=mix(c,vec3(.93,1.,1.06)*pow(lum(c),.72)*.62,b.x*.8);
      vec3 alb=c/(lum(c)+.05); vec3 dir=uRight*vM.x+uUp*vM.y-uBack*uD; float y=away(vM); vec3 P=uEye+dir*((-y-uEye.z)/dir.z); vec3 g=vec3(0.);
      for(int k=0;k<8;k++){ if(G[k].w<=0.) continue; vec3 d=G[k].xyz-P; float s=dot(d,d); g+=GC[k]*G[k].w*(float(a00)==GR[k]?1.:.12)/(1.+1.7*s+.5*s*s); }
      c+=g*(mix(vec3(1.),alb,.55)*(.035+.5*lum(c)/(lum(c)+.35))); c+=c*vec3(.35,.7,1.25)*b.z*1.3; c+=(c*.45+vec3(.012,.009,.003))*b.w;
      if(b.y>.001&&uCut<.5) c=mix(c,unlight(texture2D(tShut,h).rgb,1.6)*uMoonC*1.25,b.y);
      if(uCut<.5&&uCut>-.5){ vec2 e=min(vM-uHouse.xz,uHouse.yw-vM); alpha=smoothstep(0.,.5,min(e.x,e.y)); } gl_FragColor=vec4(c,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      gl_FragColor=vec4(gl_FragColor.rgb*(uCut>.5?1.:alpha),alpha); }`;
  const WIDE_FRAG = `uniform sampler2D tWide; uniform vec4 uWide; uniform vec3 uMoonC; varying vec2 vUv,vM; void main(){ vec2 q=(vM-uWide.xz)/(uWide.yw-uWide.xz); q.x=abs(q.x); q.x=1.-abs(1.-q.x); gl_FragColor=vec4(mix(vec3(.006,.005,.006),pow(texture2D(tWide,clamp(q,.001,.999)).rgb,vec3(2.2))*1.6*uMoonC,smoothstep(-13.5,-9.,vM.y)),1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`;
  const BODY_VERT = `
    #include <common>
    #include <skinning_pars_vertex>
    attribute vec4 tone; attribute float lit; uniform float uTime,uWild; varying vec3 vN,vP,vC,vR; varying float vAo,vLit;
    void main(){ vec3 objectNormal=normal;
      #include <skinbase_vertex>
      #include <skinnormal_vertex>
      vec3 transformed=position; float low=1.-smoothstep(.0,1.05,position.y); if(uWild>0.){ float w=uWild*low*low; transformed.x+=sin(position.y*4.+uTime*1.7+position.z*3.)*.09*w; transformed.z+=(cos(position.y*3.3+uTime*1.3+position.x*4.)*.08-.16)*w; transformed.xz*=1.+.1*w*sin(uTime*1.1+position.y*5.); }
      #include <skinning_vertex>
      vR=position; vec4 w=modelMatrix*vec4(transformed,1.); vP=w.xyz; vN=normalize(mat3(modelMatrix)*objectNormal); vC=tone.rgb*tone.rgb*(tone.rgb*.305+.682)+tone.rgb*.0125; vAo=tone.a; vLit=lit; gl_Position=projectionMatrix*viewMatrix*w; }`;
  const HIDE = 'if(uSolo<.5&&uFree<.5&&-vP.z>away(seen(vP))+.09) discard;';
  const BODY_FRAG = COMMON + `
    uniform vec3 uMoonC,uLampP,uLampK,uSpook; uniform float uSolo,uFree,uAlpha; varying vec3 vN,vP,vC,vR; varying float vAo,vLit;
    void main(){ ${HIDE} vec3 N=normalize(vN); if(!gl_FrontFacing) N=-N; vec3 V=normalize(uEye-vP); float ao=vAo*vAo*.75+.25*vAo; vec3 c=vC*ao*uMoonC*(.05+.16*max(0.,dot(N,normalize(vec3(-.5,.6,.7)))));
      float rim=pow(1.-max(0.,dot(N,V)),3.); c+=uMoonC*vec3(.45,.62,1.)*rim*max(0.,dot(N,normalize(vec3(-.6,.6,-.7)))+.25)*.5*vAo; vec3 d=uLampP-vP; float r=length(d); d/=r; c+=vC*ao*uLampK*(max(0.,dot(N,d))*.75+.25)/(1.1+.42*r*r);
      c+=vC*ao*uLampK*.055; c+=(vC*.5+rim*.6)*uSpook*vAo; c+=vC*vLit*3.2; gl_FragColor=vec4(c,1.); if(uSolo>.5){ gl_FragColor.rgb=pow(1.-exp(-c*2.1),vec3(1./2.2)); return; }
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`;
  const GHOST_FRAG = COMMON + `
    uniform vec3 uTint; uniform float uSolo,uFree,uAlpha,uDim,uTime,uHem,uGlow; varying vec3 vN,vP,vC,vR; varying float vAo,vLit;
    float h3(vec3 p){ return fract(sin(dot(p,vec3(127.1,311.7,74.7)))*43758.5); } float n3(vec3 p){ vec3 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+1.),f.x),f.y),f.z); }
    void main(){ ${HIDE} vec3 N=normalize(vN); if(!gl_FrontFacing) N=-N; vec3 V=normalize(uEye-vP); float L=lum(vC), f=pow(1.-abs(dot(N,V)),2.), pale=smoothstep(.01,.06,L); float smoke=n3(vec3(vR.x*5.,vR.y*3.-uTime*.5,vR.z*5.))*.6+n3(vec3(vR.x*13.,vR.y*7.-uTime*.9,vR.z*13.))*.4;
      float fade=smoothstep(uHem,uHem+.62,vR.y+smoke*.42-.08); vec3 key=normalize(vec3(-.45,.7,.6)); float shade=(.18+.82*vAo*vAo)*(.42+.5*max(0.,dot(N,key))+.14*N.y); vec3 c=mix(uTint*uTint*(L*1.25+.04),vC*vec3(.8,.95,1.15),.42)*shade*uGlow*1.35; c+=uTint*f*pale*.62*uGlow*(.6+.5*smoke); c*=.9+.2*smoke;
      c=mix(c,vec3(.006,.010,.022)+uTint*f*f*.22,uDim); float a=uAlpha*fade*mix(.8+.2*f,.94,uDim); a=max(a,(1.-pale)*uAlpha*.96*fade); c+=vC*vLit*3.4*uAlpha*(1.-uDim); a=max(a,vLit*uAlpha*(1.-uDim)); if(a<.02) discard; gl_FragColor=vec4(c,a); if(uSolo>1.5) c=mix(uTint*uTint*.34,vec3(.95,1.05,1.),pow(abs(dot(N,V)),3.)*.75); if(uSolo>.5){ gl_FragColor=vec4(pow(1.-exp(-c*2.3),vec3(1./2.2)),smoothstep(0.,.75,a)); return; }
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      gl_FragColor.rgb*=a; }`;
  const DOT_VERT = 'attribute vec4 tint; attribute float size; uniform float uPx; varying vec4 vT; void main(){ vT=tint; vec4 p=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*p; gl_PointSize=size*uPx; }';
  const DOT_FRAG = `varying vec4 vT; void main(){ float r=length(gl_PointCoord-.5)*2.; float a=pow(max(0.,1.-r),2.2)+smoothstep(.22,.0,r)*.8; gl_FragColor=vec4(vT.rgb*vT.a*a,vT.a*a*.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`;
  const SOFT_FRAG = `uniform vec3 uC; uniform float uA; varying vec2 vUv; void main(){ float r=length(vUv-.5)*2.; float a=uA*pow(max(0.,1.-r),1.6); gl_FragColor=vec4(uC*a,a);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`;

  window.View3D = function (canvas, S, fixed) {
    const T = window.THREE, H = window.HOUSE, C = window.CAST3D; if (!T || !H || !C || location.protocol === 'file:') return null;
    let gl; try { gl = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); } catch (e) { return null; } if (!gl.capabilities.isWebGL2) return null;
    gl.toneMapping = T.AgXToneMapping; gl.toneMappingExposure = 1.5; gl.setClearColor(0x05070f, 1); gl.sortObjects = true;
    const scene = new T.Scene(), cam = new T.PerspectiveCamera(20, 1, 20, 200), V3 = T.Vector3, at = p => new V3(p[0], p[2], -p[1]); // metres in the plan: across, away, up
    const eye = at(H.cam.at), aim = at(H.cam.look); cam.position.copy(eye); cam.lookAt(aim); cam.updateMatrixWorld(); const right = new V3(), up = new V3(), back = new V3(); cam.matrixWorld.extractBasis(right, up, back); const D = H.D, board = new T.Group(); board.position.copy(aim); board.quaternion.copy(cam.quaternion); board.updateMatrixWorld(); scene.add(board);
    const uv = p => { const d = p.clone().sub(eye), z = -d.dot(back); return [d.dot(right) / z * D, d.dot(up) / z * D]; };

    // Quality steps down by itself on a slow device: 2 is sharp with glow, 1 is softer with glow, 0 is plain.
    const small = Math.min(screen.width, screen.height) < 700 || matchMedia('(pointer:coarse)').matches; let level = fixed === undefined ? 2 : fixed, slow = [], since = 0, size = [300, 300]; const composer = new T.EffectComposer(gl, new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType, samples: small ? 0 : 4 }));
    composer.addPass(new T.RenderPass(scene, cam)); composer.addPass(new T.UnrealBloomPass(new T.Vector2(64, 64), .3, .55, .95)); composer.addPass(new T.OutputPass());
    const ratio = () => Math.min(window.devicePixelRatio || 1, [1, 1.35, 2][level]);
    function fit() { gl.setPixelRatio(ratio()); gl.setSize(size[0], size[1], false); composer.setPixelRatio(ratio()); composer.setSize(size[0], size[1]); }
    function pace(dt) { if (fixed !== undefined || document.hidden) return; since += dt; if (since < 2) return; slow.push(dt); if (slow.length < 50) return; const mean = slow.sort((a, b) => a - b)[25]; slow = []; if (mean > .034 && level > 0) { level--; since = 0; fit(); } }

    // ---- Pictures and people arrive over the network. Until they do, the screen stays dark and the menus work.
    const dir = 'pictures/' + (small || (fixed === 0) ? 'sd' : 'hd') + '/', loader = new T.TextureLoader(), tex = {}, blank = new T.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); blank.needsUpdate = true; let geos = null, ok = false;
    const picture = n => new Promise((yes, no) => loader.load(dir + n + '.webp', t => { t.colorSpace = T.NoColorSpace; t.generateMipmaps = n !== 'depth'; t.minFilter = n === 'depth' ? T.LinearFilter : T.LinearMipmapLinearFilter; t.anisotropy = 4; tex[n] = t; yes(); }, undefined, no));
    const NAMES = ['house-moon', 'house-lamp', 'depth', 'shut', 'wide', 'air', 'things'], ready = Promise.all(NAMES.map(picture).concat(fetch('pictures/people.bin').then(r => { if (!r.ok) throw new Error('people'); return r.arrayBuffer(); }).then(b => { geos = b; }))).then(() => { fill(); ok = true; });

    // Which room each point of the picture is in.
    const ids = (() => { const [u0, u1, v0, v1] = H.house, W = 640, h = Math.round(W * (v1 - v0) / (u1 - u0)), d = new Uint8Array(W * h), polys = H.order.map(n => H.rooms[n].face).concat([H.shaft]); polys.forEach((p, i) => { const X = p.map(q => (q[0] - u0) / (u1 - u0) * W), Y = p.map(q => (q[1] - v0) / (v1 - v0) * h); for (let y = Math.max(0, Math.floor(Math.min(...Y))); y <= Math.min(h - 1, Math.max(...Y)); y++) { const cuts = []; for (let a = 0, b = p.length - 1; a < p.length; b = a++) if (Y[a] > y !== Y[b] > y) cuts.push(X[a] + (y - Y[a]) / (Y[b] - Y[a]) * (X[b] - X[a])); cuts.sort((a, b) => a - b); for (let k = 0; k + 1 < cuts.length; k += 2) for (let x = Math.max(0, Math.round(cuts[k])); x <= Math.min(W - 1, cuts[k + 1]); x++) d[y * W + x] = i + 1; } }); const t = new T.DataTexture(d, W, h, T.RedFormat); t.unpackAlignment = 1; t.minFilter = t.magFilter = T.NearestFilter; t.needsUpdate = true; return t; })();
    const vec4s = n => Array.from({ length: n }, () => new T.Vector4(0, 0, 0, 0)), U = { tMoon: { value: blank }, tLamp: { value: blank }, tShut: { value: blank }, tAir: { value: blank }, tDepth: { value: blank }, tWide: { value: blank }, tId: { value: ids }, uHouse: { value: new T.Vector4(...H.house) }, uWide: { value: new T.Vector4(...H.wide) }, uEye: { value: eye }, uRight: { value: right }, uUp: { value: up }, uBack: { value: back }, uD: { value: D }, BOARD: { value: board.matrixWorld }, A: { value: vec4s(16) }, B: { value: vec4s(16) }, G: { value: vec4s(8) }, GC: { value: Array.from({ length: 8 }, () => new V3()) }, GR: { value: new Array(8).fill(0) }, uMoonC: { value: new V3(1, 1, 1) }, uLampC: { value: new V3(1, 1, 1) }, uTime: { value: 0 } };
    U.A.value[0].set(1, 0, 0, 0); U.A.value[15].set(1, 0, 0, 0);
    const cardMat = (own, blend) => new T.ShaderMaterial({ uniforms: Object.assign({}, U, { uRect: { value: new T.Vector4(0, 0, 1, 1) }, uRectL: { value: new T.Vector4(0, 0, 1, 1) }, uCut: { value: 0 } }, own), vertexShader: FLAT_VERT, fragmentShader: HOUSE_FRAG, transparent: true, depthTest: false, depthWrite: false, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor });
    const card = (r, mat, order) => { const m = new T.Mesh(new T.PlaneGeometry(1, 1), mat); m.scale.set(r[1] - r[0], r[3] - r[2], 1); m.position.set((r[0] + r[1]) / 2, (r[2] + r[3]) / 2, 0); m.renderOrder = order; m.frustumCulled = false; board.add(m); return m; };
    const place4 = q => new T.Vector4(q[0], 1 - q[1] - q[3], q[2], q[3]);
    card([-95, 95, -70, 70], new T.ShaderMaterial({ uniforms: U, vertexShader: FLAT_VERT, fragmentShader: WIDE_FRAG, depthTest: false, depthWrite: false }), -20); card(H.house, cardMat({}), -19);
    const piece = (name, a, b, cut, order) => card(name === 'turn' ? H.turn : H.objects[name].rect, cardMat({ tMoon: U.tThings, tLamp: U.tThings, uRect: { value: place4(H.sheet[name][a]) }, uRectL: { value: place4(H.sheet[name][b]) }, uCut: { value: cut } }), order);
    U.tThings = { value: blank }; const turned = piece('turn', 'wm', 'wl', -1, -18), things = S.ROOMS.map((_, i) => { const o = S.OBJECTS[i]; return o ? { still: piece(o, 'wm', 'wl', -1, -17), loose: piece(o, 'sm', 'sl', 1, -16), rect: H.objects[o].rect, at: H.objects[o].at, shake: 0 } : null; });
    function fill() { U.tMoon.value = tex['house-moon']; U.tLamp.value = tex['house-lamp']; U.tShut.value = tex.shut; U.tAir.value = tex.air; U.tDepth.value = tex.depth; U.tWide.value = tex.wide; U.tThings.value = tex.things; }
    const softs = (color, alpha, order, add) => new T.Mesh(new T.PlaneGeometry(1, 1), Object.assign(new T.ShaderMaterial({ uniforms: { uC: { value: new T.Color(color) }, uA: { value: alpha } }, vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: SOFT_FRAG, transparent: true, depthTest: false, depthWrite: false, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: add ? T.OneFactor : T.OneMinusSrcAlphaFactor }), {}));
    const mist = line(5, k => { const m = softs(0x5f7ba8, .07, 8); m.scale.set(13 + k * 5, 2.4, 1); m.position.set(-14 + k * 28, -4.9 + (k * 7 % 1) * .8, 0); m.renderOrder = 8; m.userData.x = m.position.x; board.add(m); return m; });

    // ---- People and ghosts, from art/people.py: real points, a skeleton, and a colour for every part.
    const made = {}; function body(name) { // geometry is shared; colours are per person
      if (made[name]) return made[name]; const c = C.who[name], v = new DataView(geos, c.at, c.n * 20), n = c.n, pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), bone = new Uint8Array(n * 4), wt = new Uint8Array(n * 4), slot = new Uint8Array(n), ao = new Uint8Array(n);
      for (let i = 0; i < n; i++) { const o = i * 20; for (let k = 0; k < 3; k++) { pos[i * 3 + k] = v.getInt16(o + k * 2, true) / 32767 * c.big; nor[i * 3 + k] = v.getInt8(o + 8 + k) / 127; } slot[i] = v.getUint8(o + 6); ao[i] = v.getUint8(o + 7); for (let k = 0; k < 4; k++) { bone[i * 4 + k] = v.getUint8(o + 12 + k); wt[i * 4 + k] = v.getUint8(o + 16 + k); } }
      return made[name] = { c, n, slot, ao, pos: new T.BufferAttribute(pos, 3), nor: new T.BufferAttribute(nor, 3), bone: new T.BufferAttribute(bone, 4), wt: new T.BufferAttribute(wt, 4, true), index: new T.BufferAttribute(new Uint16Array(geos.slice(c.tri, c.tri + c.t * 2)), 1), tall: c.big };
    }
    const GLOW = C.slots.indexOf('glow'), hash = s => { let n = 7; for (const ch of String(s)) n = (n * 31 + ch.charCodeAt(0)) % 9973; return n; };
    function figure(name, colours, mats) {
      const b = body(name), g = new T.BufferGeometry(), tone = new Uint8Array(b.n * 4), lit = new Uint8Array(b.n), pal = b.c.pal.map((h, i) => colours && colours[C.slots[i]] !== undefined ? colours[C.slots[i]] : h); for (let i = 0; i < b.n; i++) { const h = pal[b.slot[i]]; tone[i * 4] = h >> 16; tone[i * 4 + 1] = h >> 8 & 255; tone[i * 4 + 2] = h & 255; tone[i * 4 + 3] = b.ao[i]; lit[i] = b.slot[i] === GLOW ? 255 : 0; }
      g.setAttribute('position', b.pos); g.setAttribute('normal', b.nor); g.setAttribute('skinIndex', b.bone); g.setAttribute('skinWeight', b.wt); g.setAttribute('tone', new T.BufferAttribute(tone, 4, true)); g.setAttribute('lit', new T.BufferAttribute(lit, 1, true)); g.setIndex(b.index);
      const J = b.c.j, bones = J.map((p, i) => { const o = new T.Bone(), q = C.up[i] >= 0 ? J[C.up[i]] : [0, 0, 0]; o.position.set(p[0] - q[0], p[1] - q[1], p[2] - q[2]); return o; }); bones.forEach((o, i) => { if (C.up[i] >= 0) bones[C.up[i]].add(o); }); const sk = new T.Skeleton(bones, J.map(p => new T.Matrix4().makeTranslation(-p[0], -p[1], -p[2]))), root = new T.Group(); root.add(bones[0]);
      const meshes = mats.map(m => { const o = new T.SkinnedMesh(g, m); o.bind(sk, new T.Matrix4()); o.frustumCulled = false; root.add(o); return o; }); root.userData = { bones, pose: bones.map(() => [0, 0, 0]), hip: J[0][1], meshes, tall: b.c.j[4][1] + .32, geo: g }; return root;
    }
    const BI = Object.fromEntries(C.bones.map((n, i) => [n, i])), own = o => Object.assign({}, U, { uSolo: { value: 0 }, uFree: { value: 0 }, uAlpha: { value: 1 }, uWild: { value: 0 } }, o);
    function person(kind, id) {
      const n = hash(id), mat = new T.ShaderMaterial({ uniforms: own({ uLampP: { value: new V3() }, uLampK: { value: new V3() }, uSpook: { value: new V3() } }), vertexShader: BODY_VERT, fragmentShader: BODY_FRAG, side: T.DoubleSide, transparent: true, depthWrite: true }), colours = kind === 'psychic' && BUILD[id] === 'f' ? { skin: SKIN[n % 6] } : { skin: SKIN[n % 6], hair: HAIR[(n >> 3) % 6] }, f = figure(kind + '-' + (BUILD[id] || (n % 2 ? 'm' : 'f')), colours, [mat]); f.userData.mat = mat; f.scale.setScalar(.98 + (n % 7) * .012); return f;
    }
    function ghost(id) {
      const u = own({ uTint: { value: new T.Color(TINT[id]) }, uDim: { value: 0 }, uHem: { value: PAWS[id] || id === 'glim' ? -1.2 : id === 'gloam' ? .1 : id === 'thimble' || id === 'wick' ? .22 : .06 }, uGlow: { value: 1 }, uWild: { value: 1 } }), base = { uniforms: u, vertexShader: BODY_VERT, fragmentShader: GHOST_FRAG, side: T.DoubleSide }, pre = new T.ShaderMaterial(Object.assign({ colorWrite: false, transparent: true, depthWrite: true }, base)), skin = new T.ShaderMaterial(Object.assign({ transparent: true, depthWrite: false, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor }, base));
      if (id === 'glim') skin.blendDst = T.OneFactor; const f = figure(id, null, id === 'glim' ? [skin] : [pre, skin]); f.userData.meshes.forEach((m, i) => { m.renderOrder = 4 + i; }); f.userData.u = u; f.userData.id = id; f.userData.wild = PAWS[id] ? .0001 : id === 'tatter' ? 1.5 : 1; f.userData.yaw = id === 'biscuit' ? .85 : 0; return f;
    }
    // ---- Moving a skeleton: every pose is a few angles, and everything eases from one to the next.
    const Z = () => ({}), aimPose = (f, p, k) => { const { bones, pose } = f.userData; for (const n in BI) { const i = BI[n], t = p[n] || [0, 0, 0], q = pose[i]; for (let a = 0; a < 3; a++) q[a] += (t[a] - q[a]) * k; bones[i].rotation.set(q[0], q[1], q[2]); } bones[0].position.y = f.userData.hip + (f.userData.sink = (f.userData.sink || 0) + ((p.sink || 0) - (f.userData.sink || 0)) * k); };
    function live(f, s) { // how a visitor stands: s = {walk, fear, jolt, carry, held, yours, plan, t}
      const p = Z(), t = s.t, a = s.fear, w = s.walk; p.armL = [0, 0, -.2]; p.armR = [0, 0, .2]; p.foreL = [-.25, 0, 0]; p.foreR = [-.25, 0, 0]; p.chest = [.02 + .02 * Math.sin(t * 1.7), 0, 0]; p.head = [.03, .3 * Math.sin(t * .6) + .15 * Math.sin(t * 1.43), 0]; p.hips = [0, 0, .015 * Math.sin(t * .8)];
      if (s.carry) { p.armL = [-.95, 0, .1]; p.armR = [-.95, 0, -.1]; p.foreL = [-.55, 0, 0]; p.foreR = [-.55, 0, 0]; p.spine = [-.12, 0, 0]; } else if (s.plan === 'trap' || s.plan === 'drive') { p.armR = [-1.25, 0, .1]; p.foreR = [-.2, 0, 0]; p.armL = [-.5, 0, -.1]; p.foreL = [-1.1, 0, 0]; p.head = [.05, 0, 0]; } else if (s.plan === 'calm') { p.armL = [-.55 + .1 * Math.sin(t * 2), 0, .25]; p.armR = [-.55 - .1 * Math.sin(t * 2), 0, -.25]; p.foreL = p.foreR = [-.7, 0, 0]; } else if (s.plan === 'lift' || s.plan === 'strip') { p.armL = [-.7 + .25 * Math.sin(t * 3), 0, 0]; p.armR = [-.8 - .25 * Math.sin(t * 3), 0, 0]; p.foreL = p.foreR = [-.7, 0, 0]; p.spine = [.15, 0, 0]; } else if (s.plan === 'look') p.foreL = [-1.5, .2, 0];
      if (a > .15 && !s.carry) { const k = Math.min(1, (a - .15) * 1.25), sh = Math.sin(t * 31) * .02 * k; p.spine = [.2 * k + sh, 0, 0]; p.chest = [.22 * k, sh * 2, 0]; p.head = [-.15 * k, .5 * Math.sin(t * 2.3) * k, 0]; p.armL = [-.75 * k, 0, -.2 - .25 * k]; p.armR = [-.75 * k, 0, .2 + .25 * k]; p.foreL = [-.25 - 1.75 * k, 0, 0]; p.foreR = [-.25 - 1.75 * k, 0, 0]; p.thighL = [-.3 * k, 0, 0]; p.thighR = [-.3 * k, 0, 0]; p.shinL = p.shinR = [.6 * k, 0, 0]; p.footL = p.footR = [-.3 * k, 0, 0]; p.sink = -.045 * k; }
      if (s.yours) { p.armL = [-1.35 + .08 * Math.sin(t * 1.3), 0, -.1]; p.armR = [-1.35 + .08 * Math.cos(t * 1.1), 0, .1]; p.foreL = p.foreR = [-.15, 0, 0]; p.head = [.35, 0, .35 + .1 * Math.sin(t * .9)]; p.chest = [.1, 0, .1]; } if (s.held) { p.armL = [.1, 0, -.32]; p.armR = [.1, 0, .32]; p.foreL = p.foreR = [0, 0, 0]; p.head = [-.2, .1 * Math.sin(t * 9), 0]; p.chest = [0, .06 * Math.sin(t * 13), 0]; }
      if (w) { const q = Math.sin(s.phase), c = Math.cos(s.phase), g = s.run ? 1.5 : 1; p.thighL = [-q * .5 * g, 0, 0]; p.thighR = [q * .5 * g, 0, 0]; p.shinL = [Math.max(0, c) * .85 * g + .05, 0, 0]; p.shinR = [Math.max(0, -c) * .85 * g + .05, 0, 0]; p.footL = [Math.max(0, -q) * .3, 0, 0]; p.footR = [Math.max(0, q) * .3, 0, 0]; p.sink = -.02 - .02 * Math.abs(q); p.hips = [0, q * .09, 0]; if (!s.carry && !s.yours) { p.armL = [q * .5 * g, 0, -.2]; p.armR = [-q * .5 * g, 0, .2]; p.foreL = [-.4 * g, 0, 0]; p.foreR = [-.4 * g, 0, 0]; p.spine = [.06 * g, 0, 0]; } if (s.run) { p.armL = [-2.6 + .4 * q, 0, .3]; p.armR = [-2.6 - .4 * q, 0, -.3]; p.foreL = p.foreR = [-.3, 0, 0]; } }
      if (s.jolt > 0) { const k = Math.min(1, s.jolt * 3); p.armL = [-.6 * k, 0, 1.7 * k]; p.armR = [-.6 * k, 0, -1.7 * k]; p.foreL = [-.9 * k, 0, .4]; p.foreR = [-.9 * k, 0, -.4]; p.spine = [-.28 * k, 0, 0]; p.head = [-.25 * k, 0, 0]; p.sink = .05 * k; } return p;
    }
    function flicker(s) { // a flame leaning on nothing, with four sparks going round it
      const t = s.t, k = s.pop > 0 ? 1 + s.pop * 2 : 1, p = { hips: [.05 * Math.sin(t * 1.3), t * .5, .07 * Math.sin(t * 1.9)], spine: [.06 * Math.sin(t * 2.3), -t * .5, .08 * Math.sin(t * 1.7 + 1)], chest: [0, t * .35, 0] };
      p.armL = [0, t * .8 * k, .35 * Math.sin(t * .9)]; p.armR = [.2 * Math.sin(t), t * .6 * k + 1, .3 * Math.cos(t * .7)]; p.thighL = [.3 * Math.sin(t * .8), -t * .7 * k, 0]; p.thighR = [0, t * .9 * k + 2, .3 * Math.sin(t * 1.1)]; if (s.spent) p.sink = -.25; return p;
    }
    function hound(s) { // four feet on the floor, breathing, and a slow swing of the head
      const t = s.t, q = Math.sin(s.step || 0), c = Math.cos(s.step || 0), w = s.walk || 0, p = { chest: [.015 * Math.sin(t * 2.1), 0, 0], neck: [.08 * Math.sin(t * .7) - .05, .25 * Math.sin(t * .43), 0], head: [.06 * Math.sin(t * .9), .3 * Math.sin(t * .43 + .4), .12 * Math.max(0, Math.sin(t * .31) - .6)], hips: [0, .05 * Math.sin(t * 5) * (s.happy ? 1 : .25), 0] };
      p.armL = [q * .5 * w, 0, 0]; p.foreL = [Math.max(0, c) * .7 * w, 0, 0]; p.thighR = [q * .45 * w, 0, 0]; p.shinR = [-Math.max(0, c) * .5 * w, 0, 0]; p.armR = [-q * .5 * w, 0, 0]; p.foreR = [Math.max(0, -c) * .7 * w, 0, 0]; p.thighL = [-q * .45 * w, 0, 0]; p.shinL = [-Math.max(0, -c) * .5 * w, 0, 0];
      if (s.pop > 0) { const k = Math.min(1, s.pop * 1.6); p.neck = [-.5 * k, 0, 0]; p.head = [-.55 * k + .1 * Math.sin(t * 26) * k, 0, 0]; p.chest = [-.12 * k, 0, 0]; } if (s.spent) { p.neck = [.5, 0, 0]; p.head = [.25, 0, 0]; } if (s.caught) p.head = [.3, .5 * Math.sin(t * 8), 0]; return p;
    }
    function imp(s) { // the demon shifts from foot to foot, and swings its fists
      const t = s.t, q = Math.sin(s.step || 0), w = s.walk || 0, b = Math.sin(t * 1.6), p = { hips: [0, 0, .05 * b], spine: [.06, .1 * Math.sin(t * .7), -.04 * b], chest: [.04 * Math.sin(t * 2.4), 0, 0], head: [.05 + .06 * Math.sin(t * 1.1), .4 * Math.sin(t * .57), .1 * Math.sin(t * .9)], armL: [-.2 + .15 * b + q * .5 * w, 0, .1], armR: [-.2 - .15 * b - q * .5 * w, 0, -.1], foreL: [-.4, 0, 0], foreR: [-.4, 0, 0], thighL: [-q * .6 * w, 0, 0], thighR: [q * .6 * w, 0, 0] };
      if (s.pop > 0) { const k = Math.min(1, s.pop * 1.6); p.armL = [-2.3 * k, 0, .5 * k]; p.armR = [-2.3 * k, 0, -.5 * k]; p.head = [-.35 * k, 0, .12 * Math.sin(t * 24) * k]; p.sink = .05 * Math.abs(Math.sin(t * 12)) * k; } if (s.spent) { p.head = [.4, 0, 0]; p.sink = -.04; p.armL = p.armR = [0, 0, 0]; } if (s.caught) { p.armL = [-2, 0, .3 * Math.sin(t * 9)]; p.armR = [-2, 0, .3 * Math.cos(t * 9)]; } return p;
    }
    const HOLDS = { ash: 'L', fern: 'L', wick: 'R', velvet: 'R', thimble: 'R', moth: 'R' };
    function drift(f, s) { // how a ghost hangs in the air
      if (f.userData.id === 'glim') return flicker(s); if (f.userData.id === 'biscuit') return hound(s); if (f.userData.id === 'cinder') return imp(s);
      const p = Z(), t = s.t, id = f.userData.id; p.hips = [.12, 0, .04 * Math.sin(t * .7)]; p.spine = [-.06, 0, .04 * Math.sin(t * .9 + 1)]; p.chest = [.05 * Math.sin(t * 1.1), .1 * Math.sin(t * .6), 0]; p.head = [.05 + .05 * Math.sin(t * .8), .25 * Math.sin(t * .5), .08 * Math.sin(t * .63)]; p.thighL = [.3 + .06 * Math.sin(t), 0, 0]; p.thighR = [.42 + .06 * Math.cos(t), 0, 0]; p.shinL = [.35, 0, 0]; p.shinR = [.5, 0, 0]; p.footL = p.footR = [.6, 0, 0];
      p.armL = [-.18 + .08 * Math.sin(t * 1.1), 0, .12 + .06 * Math.sin(t * .9)]; p.armR = [-.18 + .08 * Math.cos(t * 1.2), 0, -.12 - .06 * Math.sin(t * .9 + 1)]; p.foreL = [-.45, 0, 0]; p.foreR = [-.45, 0, 0]; if (id === 'moth') { p.armL[2] += .3; p.armR[2] -= .3; } if (HOLDS[id] === 'L') { p.armL = [-.55, 0, .1]; p.foreL = [-.5, 0, 0]; } if (HOLDS[id] === 'R') { p.armR = [id === 'wick' ? -.1 : -.55, 0, id === 'wick' ? .05 : -.1]; p.foreR = [id === 'wick' ? -.1 : -.7, 0, 0]; }
      if (s.pop > 0) { const k = Math.min(1, s.pop * 1.6); p.armL = [-1.9 * k, 0, .55 * k]; p.armR = [-1.9 * k, 0, -.55 * k]; p.foreL = [-.5 * k, 0, 0]; p.foreR = [-.5 * k, 0, 0]; p.head = [-.25 * k, 0, .15 * Math.sin(t * 20) * k]; p.spine = [.25 * k, 0, 0]; } if (s.spent) { p.head = [.42, .1 * Math.sin(t * .4), 0]; p.armL = [0, 0, -.1]; p.armR = [0, 0, .1]; p.foreL = p.foreR = [-.1, 0, 0]; } if (s.caught) { p.armL = [-2.4, 0, .2 + .2 * Math.sin(t * 7)]; p.armR = [-2.4, 0, -.2 + .2 * Math.sin(t * 6)]; } return p;
    }

    // ---- Sparks, dust and fireflies are one cloud of dots.
    const MAX = 700, dp = new Float32Array(MAX * 3), dt4 = new Float32Array(MAX * 4), ds = new Float32Array(MAX), dg = new T.BufferGeometry(); dg.setAttribute('position', new T.BufferAttribute(dp, 3)); dg.setAttribute('tint', new T.BufferAttribute(dt4, 4)); dg.setAttribute('size', new T.BufferAttribute(ds, 1)); const dots = new T.Points(dg, new T.ShaderMaterial({ uniforms: { uPx: { value: 20 } }, vertexShader: DOT_VERT, fragmentShader: DOT_FRAG, transparent: true, depthTest: false, depthWrite: false, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneFactor })); dots.frustumCulled = false; dots.renderOrder = 9; scene.add(dots); let bits = [], used = 0; const col = new T.Color();
    const dot = (x, y, z, hex, a, s) => { if (used >= MAX) return; col.set(hex); const i = used++; dp[i * 3] = x; dp[i * 3 + 1] = y; dp[i * 3 + 2] = z; dt4[i * 4] = col.r * 2.4; dt4[i * 4 + 1] = col.g * 2.4; dt4[i * 4 + 2] = col.b * 2.4; dt4[i * 4 + 3] = a; ds[i] = s; };
    function burst(p, hex, n) { for (let i = 0; i < n; i++) { const a = i / n * TAU, k = .6 + (i * .37 % 1) * .9; bits.push({ p: p.clone(), v: new V3(Math.cos(a) * k, .7 + (i * .61 % 1) * 1.2, Math.sin(a) * k * .6), t: 0, hex, s: .1 + (i * .29 % 1) * .12 }); } }

    // ---- Where the camera looks. The house is fitted into the clear part of the screen; zoom and pan move within that.
    const EDGE = [-8.15, 8.3, -9.1, 11.45]; let pad = { l: 0, r: 0, t: 0, b: 0 }, home = 1, look = { u: 0, v: 0, z: 1 }, now = { u: 0, v: 0, z: 1 }, mark = 0;
    const px = () => home * now.z, mid = () => [pad.l + (size[0] - pad.l - pad.r) / 2, pad.t + (size[1] - pad.t - pad.b) / 2];
    function clampLook() { look.z = Math.max(1, Math.min(4.5, look.z)); const k = home * look.z, iw = (size[0] - pad.l - pad.r) / k, ih = (size[1] - pad.t - pad.b) / k, c = (v, a, b, s) => s >= b - a ? (a + b) / 2 : Math.max(a + s / 2, Math.min(b - s / 2, v)); look.u = c(look.u, EDGE[0], EDGE[1], iw); look.v = c(look.v, EDGE[2], EDGE[3], ih); }
    function lens() { const k = px(), [mx, my] = mid(), n = cam.near / D, l = now.u - mx / k, r = now.u + (size[0] - mx) / k, t = now.v + my / k, b = now.v - (size[1] - my) / k; cam.projectionMatrix.makePerspective(l * n, r * n, t * n, b * n, cam.near, cam.far); cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert(); dots.material.uniforms.uPx.value = k * ratio(); mark++; }
    const toScreen = (u, v) => { const k = px(), [mx, my] = mid(); return [(mx + (u - now.u) * k) / size[0] * 100, (my - (v - now.v) * k) / size[1] * 100]; }, project = p => toScreen(...uv(p)), boxOf = pts => { const q = pts.map(p => toScreen(p[0], p[1])), X = q.map(p => p[0]), Y = q.map(p => p[1]), l = Math.min(...X), t = Math.min(...Y); return { x: l, y: t, w: Math.max(...X) - l, h: Math.max(...Y) - t }; };

    // ---- Walking
    const name = i => S.ROOMS[i], floor = i => H.rooms[name(i)].z, spot = (room, n) => { const l = STAND[name(room)], q = l[n % l.length], k = Math.floor(n / l.length); return at([q[0] + k * .35, q[1] + k * .25, floor(room)]); }, perch = (room, n) => { const q = PERCH[name(room)][n % 2]; return at([q[0], q[1], floor(room)]); };
    const hop = (a, b) => { const x = LINK[name(a) + ' ' + name(b)], y = LINK[name(b) + ' ' + name(a)]; return x ? x.map(at) : y ? y.map(at).reverse() : null; };
    function trail(a, b) { const seen = { [a]: null }, q = [a]; while (q.length) { const r = q.shift(); if (r === b) break; for (let i = 0; i < S.ROOMS.length; i++) if (!(i in seen) && hop(r, i)) { seen[i] = r; q.push(i); } } if (!(b in seen)) return null; const steps = []; for (let r = b; r !== a; r = seen[r]) steps.unshift(hop(seen[r], r)); return steps.flat(); }
    const long = (from, l) => l.reduce((n, p) => [n[0] + p.distanceTo(n[1]), p], [0, from])[0];
    function send(q, points, time) { q.userData.path = points; q.userData.speed = Math.max(1.6, long(q.position, points) / (time || 1.5)); }
    function stride(q, dt) { const u = q.userData; let left = u.speed * dt, moved = 0; while (left > 0 && u.path.length) { const p = u.path[0], d = p.clone().sub(q.position), n = d.length(); if (n > .02 && Math.hypot(d.x, d.z) > .01) u.face = Math.atan2(d.x, d.z); if (n <= left) { q.position.copy(p); left -= n; moved += n; u.path.shift(); } else { q.position.addScaledVector(d, left / n); moved += left; left = 0; } } u.phase = (u.phase || 0) + Math.min(moved, .22) * 4.4; return moved > 0; }
    const turn = (q, to, k) => { let d = to - q.rotation.y; while (d > Math.PI) d -= TAU; while (d < -Math.PI) d += TAU; q.rotation.y += d * k; };
    function shadow() { const m = softs(0x000000, .62, -10); m.rotation.x = -Math.PI / 2; m.scale.set(.95, .7, 1); m.renderOrder = -10; m.material.uniforms.uC.value.set(0); scene.add(m); return m; }
    const drop = q => { scene.remove(q); if (q.userData.shade) scene.remove(q.userData.shade); if (q.userData.load) board.remove(q.userData.load); q.userData.geo.dispose(); };

    const MOOD = { evening: [[1.02, .62, .74], 1.06, 1.55], night: [[.56, .64, .8], 1.12, 1.55], dawn: [[3.1, 1.95, 1.35], .35, 1.45] }, people = new Map(), ghosts = new Map(), waiting = [], leaving = [], glow = new Array(16).fill(0), fearful = new Array(16).fill(0); let clock = 0, first = true, hover = { room: -1, object: false }, lampOn = new Array(16).fill(1), exposure = 1.5;
    const lampAt = S.ROOMS.map((_, i) => at(H.rooms[name(i)].lamp)), nearest = p => { let best = 0, d = 1e9; S.ROOMS.forEach((_, i) => { const r = H.rooms[name(i)], x = Math.max(r.x[0] - p.x, 0, p.x - r.x[1]), y = Math.max(r.z - p.y - .3, 0, p.y - r.z - 2.4), n = x * x + y * y * 2; if (n < d) { d = n; best = i; } }); return best; };
    const WARM = new V3(1, .56, .24), COLD = new V3(.5, .72, 1.1), tmp = new V3();
    function dress(q, extra) { const i = nearest(q.position), u = q.userData.mat.uniforms, a = U.A.value[i + 1]; u.uLampP.value.lerp(lampAt[i], first ? 1 : .2); tmp.copy(WARM).lerp(COLD, a.y).multiplyScalar(2.9 * Math.min(1, a.x)); u.uLampK.value.lerp(tmp, first ? 1 : .2); u.uSpook.value.set(.25, .55, 1).multiplyScalar(glow[i] * .35 + (extra || 0)); }

    return {
      ready, get ok() { return ok; }, get level() { return level; }, get mark() { return mark; }, get zoomed() { return look.z > 1.01; },
      // pad is how much of each side the controls cover, so the house sits in the clear part.
      resize(w, h, p) { size = [w, h]; pad = p; const iw = Math.max(120, w - p.l - p.r), ih = Math.max(120, h - p.t - p.b); home = Math.min(iw / (EDGE[1] - EDGE[0]), ih / (EDGE[3] - EDGE[2])); fit(); clampLook(); now = Object.assign({}, look); lens(); },
      pan(dx, dy) { look.u -= dx / px(); look.v += dy / px(); clampLook(); now.u = look.u; now.v = look.v; lens(); },
      zoom(f, x, y) { const [mx, my] = mid(), k = px(), u = now.u + ((x === undefined ? mx : x) - mx) / k, v = now.v - ((y === undefined ? my : y) - my) / k, z = Math.max(1, Math.min(4.5, look.z * f)), q = home * z; look.z = z; look.u = u - ((x === undefined ? mx : x) - mx) / q; look.v = v + ((y === undefined ? my : y) - my) / q; clampLook(); },
      reset() { look = { u: 0, v: 0, z: 1 }; clampLook(); },
      rect(i) { return boxOf(H.rooms[name(i)].face); }, shape(i) { const f = H.rooms[name(i)].face, X = f.map(p => p[0]), Y = f.map(p => p[1]), l = Math.min(...X), r = Math.max(...X), b = Math.min(...Y), t = Math.max(...Y); return f.map(p => [(p[0] - l) / (r - l) * 100, (t - p[1]) / (t - b) * 100]); },
      thing(i) { const r = things[i] ? things[i].rect : [0, .01, 0, .01]; return boxOf([[r[0], r[2]], [r[1], r[3]]]); },
      ghostAt(id) { const m = ghosts.get(id); return m ? project(m.position.clone().setY(m.position.y + (m.userData.tall + .12) * m.scale.x)) : null; },
      caller(k) { const a = uv(at(CALLERS[k])); return boxOf([[a[0] - .75, a[1] + .1], [a[0] + .75, a[1] + 2.2]]); },
      hover(room, object) { hover = { room, object }; },
      point(id, room) { const p = people.get(id), q = p ? p.position.clone() : spot(room, 0); q.y += p ? p.userData.tall * p.scale.x + .12 : 1.95; return project(q); },
      event(e) {
        const p = e.id && people.get(e.id), x = e.ghost && ghosts.get(e.ghost), here = r => perch(r, 0).setY(floor(r) + 1.2);
        if (e.name === 'act') { if (!['rest', 'enter', 'leave', 'whisper'].includes(e.move)) glow[e.room] = 1; if (e.move === 'trick' || e.move === 'enter') { const o = things[e.room]; if (o) { o.shake = e.move === 'trick' ? 1.4 : .5; burst(at(o.at), 0x9fe0ff, 22); } } if (x) x.userData.pop = 1; }
        if (e.name === 'fright' && p) { p.userData.jolt = .55; burst(p.position.clone().setY(p.position.y + 1.5), e.double ? 0xffcf5c : 0xbfe4ff, e.double ? 22 : 10); }
        if (e.name === 'hurt' || e.name === 'caught') { if (x) burst(x.position.clone().setY(x.position.y + 1.2), 0xff5a4a, 24); } if (['rescued', 'freed', 'found'].includes(e.name)) burst(here(e.room), 0xaef7ff, 46);
        if (e.name === 'wishDone') for (const r of [0, 2, 3, 6]) burst(here(r), 0xffd980, 14);
        if ((e.name === 'fled' || e.name === 'lost' || e.name === 'taken') && p) { people.delete(e.id); const u = p.userData, scared = e.name === 'fled'; send(p, (trail(u.room, S.DOOR) || []).concat([at(DOORSTEP)]), scared ? 2.1 : 1.6); u.scared = scared; u.end = clock + 4; leaving.push(p); }
      },
      // Portraits of everybody for the menus, taken once.
      portraits() {
        const N = 176, rt = new T.WebGLRenderTarget(N, N, { samples: 4 }), s = new T.Scene(), c = new T.PerspectiveCamera(16, 1, .1, 60), out = { ghost: {}, person: {}, object: {} }, data = new Uint8Array(N * N * 4), cv = document.createElement('canvas'), x = cv.getContext('2d'); cv.width = cv.height = N;
        const snap = (f, y, d) => { s.add(f); f.position.set(0, 0, 0); f.rotation.y = f.userData.id === 'biscuit' ? .75 : -.32; f.updateMatrixWorld(true); const e = new V3(0, y + .25, d); U.uEye = { value: e }; f.userData.meshes.forEach(m => { m.material.uniforms.uEye = { value: e }; m.material.uniforms.uSolo.value = f.userData.id === 'glim' ? 2 : 1; }); c.position.copy(e); c.lookAt(0, y, 0); gl.setRenderTarget(rt); gl.setClearColor(0, 0); gl.clear(); gl.render(s, c); gl.readRenderTargetPixels(rt, 0, 0, N, N, data); s.remove(f); const im = x.createImageData(N, N); for (let r = 0; r < N; r++) im.data.set(data.subarray((N - 1 - r) * N * 4, (N - r) * N * 4), r * N * 4); x.putImageData(im, 0, 0); f.userData.geo.dispose(); return cv.toDataURL('image/png'); };
        const keep = U.uEye; for (const id in S.CAST) { const f = ghost(id); aimPose(f, drift(f, { t: 1, pop: 0 }), 1); f.userData.u.uTime = { value: 3 }; f.userData.u.uGlow.value = 1.25; if (id === 'glim') f.userData.meshes.forEach(m => { m.material.blendDst = T.OneMinusSrcAlphaFactor; m.material.depthWrite = true; }); f.userData.meshes.forEach(m => { m.material.uniforms.uTime = f.userData.u.uTime; m.material.uniforms.uMoonC = { value: new V3(1, 1, 1) }; }); const h = C.who[id].j[4][1]; out.ghost[id] = id === 'glim' ? snap(f, 1.16, 4.4) : id === 'cinder' ? snap(f, .52, 4.6) : id === 'biscuit' ? snap(f, .88, 5) : snap(f, h - (id === 'gloam' || id === 'wick' ? .02 : .1), id === 'gloam' || id === 'wick' || id === 'velvet' ? 4.4 : 3.6); }
        const folk = []; for (const k in S.FOLK) S.FOLK[k].forEach(n => folk.push([k, n.toLowerCase()])); for (const [k, id] of folk) { const f = person(k, id); aimPose(f, live(f, { t: 1, fear: 0 }), 1); const u = f.userData.mat.uniforms; u.uMoonC = { value: new V3(1.6, 1.7, 2) }; u.uLampP.value.set(-1.4, 2.4, 2.2); u.uLampK.value.set(3.2, 2.3, 1.6); const url = snap(f, C.who[k + '-' + BUILD[id]].j[4][1] * f.scale.x + .06, 2.5); out.person[id] = url; if (!out.person[k]) out.person[k] = url; }
        U.uEye = keep; gl.setRenderTarget(null); gl.setClearColor(0x05070f, 1); rt.dispose();
        for (const o of S.OBJECTS) if (o) { const q = H.sheet[o], im = tex.things.image, read = r => { x.clearRect(0, 0, N, N); const w = r[2] * im.width, h = r[3] * im.height, k = (N - 8) / Math.max(w, h); x.drawImage(im, r[0] * im.width, r[1] * im.height, w, h, (N - w * k) / 2, (N - h * k) / 2, w * k, h * k); return x.getImageData(0, 0, N, N); }, m = read(q.sm), l = read(q.sl); for (let i = 0; i < m.data.length; i++) if (i % 4 < 3) { const v = Math.pow(m.data[i] / 255, 2.2) * 2.6 + Math.pow(l.data[i] / 255, 2.2) * 9; m.data[i] = 255 * Math.pow(1 - Math.exp(-v * 1.9), 1 / 2.2); } x.putImageData(m, 0, 0); out.object[o] = cv.toDataURL('image/png'); }
        for (const k in made) delete made[k]; return out;
      },
      update(g, dt, still) {
        if (!ok) { gl.render(scene, cam); return; } clock += dt; pace(dt); const k0 = first ? 1 : Math.min(1, dt * 2.5), wave = still ? 0 : 1, m = MOOD[g.phase] || MOOD.night, to = (a, b, k) => a + (b - a) * (k || k0), night = g.phase === 'night'; U.uTime.value = still ? 0 : clock; used = 0;
        const far = Math.abs(look.u - now.u) * px() + Math.abs(look.v - now.v) * px() + Math.abs(look.z - now.z) * 100; if (far > .05) { const k = still || far < .6 ? 1 : 1 - Math.exp(-dt * 11); now.u += (look.u - now.u) * k; now.v += (look.v - now.v) * k; now.z += (look.z - now.z) * k; lens(); }
        U.uMoonC.value.lerp(tmp.set(...m[0]), k0); exposure = to(exposure, m[2]); gl.toneMappingExposure = exposure; const lamps = U.uLampC.value; lamps.setScalar(to(lamps.x, m[1]));
        S.ROOMS.forEach((_, i) => {
          const open = g.open[i], a = open ? S.airs(g, i) : [], A = U.A.value[i + 1], B = U.B.value[i + 1], worst = g.people.reduce((n, p) => p.room === i ? Math.max(n, p.fear / p.nerve) : n, 0); fearful[i] = to(fearful[i], worst); const made = (g.prep[i] || []).includes('dark'), dark = a.includes('dark'), want = !open ? .5 : g.stripped[i] ? .8 : made ? .035 : dark ? .42 : 1;
          lampOn[i] = to(lampOn[i], want * (1 - .6 * Math.min(1, fearful[i]))); const flick = wave ? .96 + .04 * Math.sin(clock * 6 + i * 2.1) * Math.sin(clock * 9.7 + i) : 1, scare = glow[i] > .4 && wave ? .25 + .75 * Math.abs(Math.sin(clock * 21)) : 1;
          A.set(lampOn[i] * flick * scare, to(A.y, a.includes('cold') ? 1 : 0), to(A.z, a.includes('damp') ? 1 : 0), to(A.w, a.includes('dusty') ? 1 : 0)); B.set(to(B.x, g.stripped[i] ? 1 : 0), to(B.y, open ? 0 : 1), glow[i] * .5, to(B.w, hover.room === i ? 1 : 0, Math.min(1, dt * 12))); glow[i] = Math.max(0, glow[i] - dt * 1.3);
          if (open && a.includes('dusty') && level > 0 && wave) { const r = H.rooms[name(i)]; for (let n = 0; n < 9; n++) { const q = n * 7.13 + i * 3.1, x = r.x[0] + .3 + ((q * .37 + clock * .012 * (1 + n % 3)) % 1) * (r.x[1] - r.x[0] - .6); dot(x, r.z + .3 + ((q * .61 + clock * .02) % 1) * 1.9, -.6 - (q * .23 % 1) * 1.6, 0xffcf9a, .11 * lampOn[i] + .02, .05); } }
          const o = things[i]; if (!o) return; const has = open && g.objects[i], rider = g.ghosts.some(q => q.room === i && q.into === 'thing' && !q.aboard); o.shake = Math.max(0, o.shake - dt); const loose = has && !still && (o.shake > 0 || rider); o.still.visible = has && !loose; o.loose.visible = has && loose; const r = o.rect, k = o.shake;
          if (loose) { o.loose.position.set((r[0] + r[1]) / 2 + Math.sin(clock * 47) * .05 * k, (r[2] + r[3]) / 2 + Math.abs(Math.sin(clock * 19)) * .14 * k + (rider ? .02 + .02 * Math.sin(clock * 2.4) : 0), 0); o.loose.rotation.z = Math.sin(clock * 31) * .05 * k + (rider ? Math.sin(clock * 1.9) * .012 : 0); }
          if (has) { const lift = hover.room === i && hover.object ? 1.8 : 1; for (let n = 0; n < 6; n++) { const s = clock * .16 * wave + n / 6 + i * .13, up = s % 1, w = Math.sin(n * 2.4 + i) * .42 * (r[1] - r[0]), hh = r[3] - r[2]; const P = at(o.at); dot(P.x + w, P.y - hh * .42 + up * hh * .95, P.z + .35, 0x58c8ff, Math.sin(up * Math.PI) * .75 * lift * (rider ? 1.4 : 1), .15 * lift); } }
        });
        U.A.value[15].set(g.open[11] ? .9 : .5, 0, 0, 0); turned.visible = g.stair === 1;

        const seen = new Set(), slot = {};
        for (const p of g.people) {
          seen.add(p.id); let q = people.get(p.id); const n = slot[p.room] = (slot[p.room] === undefined ? -1 : slot[p.room]) + 1, s = spot(p.room, n);
          if (!q) { q = person(p.kind, p.id); q.userData.shade = shadow(); q.userData.room = p.room; q.userData.n = n; q.userData.path = []; q.userData.jolt = 0; if (S.DOOR === p.room || hop(S.DOOR, p.room)) { q.position.copy(at(DOORSTEP)); send(q, (trail(S.DOOR, p.room) || []).concat([s]), 1.7); } else q.position.copy(s); people.set(p.id, q); scene.add(q); }
          const u = q.userData; if (u.room !== p.room) { const l = hop(u.room, p.room); if (l) send(q, l.concat([s]), 1.5); else { q.position.copy(s); u.path = []; } u.room = p.room; u.n = n; } else if (u.n !== n && !u.path.length) { send(q, [s], .6); u.n = n; }
          const walk = stride(q, dt), f = Math.max(0, Math.min(1, p.fear / p.nerve)); u.jolt = Math.max(0, u.jolt - dt); const foe = p.plan.ghost && ghosts.get(p.plan.ghost), home0 = foe && !walk ? Math.atan2(foe.position.x - q.position.x, foe.position.z - q.position.z + .6) : Math.sin(clock * .17 + hash(p.id)) * .55; turn(q, walk ? u.face : home0, Math.min(1, dt * 9));
          aimPose(q, live(q, { walk, phase: u.phase, fear: f, jolt: still ? 0 : u.jolt, carry: p.carry >= 0 || p.holds, held: p.held > 0, yours: !!p.host, plan: p.plan.do, t: (still ? 0 : clock) + hash(p.id) % 50 }), first ? 1 : 1 - Math.exp(-dt * 13)); dress(q, p.host ? .25 : 0); u.shade.position.set(q.position.x, q.position.y + .012, q.position.z);
          if (u.carry !== p.carry) { u.carry = p.carry; if (u.load) board.remove(u.load); u.load = null; if (p.carry >= 0) { const o = S.OBJECTS[p.carry]; u.load = piece(o, 'sm', 'sl', 1, 3); const r = H.objects[o].rect, k = Math.min(.62, 1.05 / Math.max(r[1] - r[0], r[3] - r[2])); u.load.scale.multiplyScalar(k); } } if (u.load) { const c = uv(q.position.clone().add(tmp.set(Math.sin(q.rotation.y) * .35, 1.12, Math.cos(q.rotation.y) * .35))); u.load.position.set(c[0], c[1], 0); }
        }
        for (const [id, q] of people) if (!seen.has(id)) { drop(q); people.delete(id); }
        for (const q of leaving.slice()) { const u = q.userData; if (clock > u.end || !u.path.length) { drop(q); leaving.splice(leaving.indexOf(q), 1); continue; } stride(q, dt); turn(q, u.face, Math.min(1, dt * 12)); aimPose(q, live(q, { walk: true, run: u.scared, phase: u.phase, fear: 0, jolt: 0, t: clock }), 1 - Math.exp(-dt * 16)); dress(q); u.shade.position.set(q.position.x, q.position.y + .012, q.position.z); if (u.load) { const c = uv(q.position.clone().setY(q.position.y + 1.12)); u.load.position.set(c[0], c[1], 0); } }

        const live2 = new Set(), beside = {}; let lit = 0; const L = U.G.value;
        for (const x of g.ghosts) {
          if (x.room < 0) continue; live2.add(x.id); let q = ghosts.get(x.id); const rider = x.caught || x.aboard || (x.into && x.into !== 'thing' ? x.into : null), on = rider && people.get(rider), thing = x.into === 'thing' && !on && things[x.room], n = on || thing ? 0 : (beside[x.room] = (beside[x.room] === undefined ? -1 : beside[x.room]) + 1);
          const paws = PAWS[x.id] && !on && !thing, goal = on ? on.position.clone().add(tmp.set(x.caught ? .55 : -.12, x.caught ? .5 : x.aboard ? .75 : .32, x.aboard ? .3 : -.28)) : thing ? at(thing.at).add(tmp.set(0, -.75, .3)) : paws ? spot(x.room, 3 - n) : perch(x.room, n).setY(floor(x.room) + .12);
          if (!q) { q = ghost(x.id); q.position.copy(goal); q.scale.setScalar(.5); q.userData.seed = hash(x.id) % 40; q.userData.lean = 0; ghosts.set(x.id, q); scene.add(q); } const u = q.userData; u.pop = Math.max(0, (u.pop || 0) - dt * 1.3); const s = 1 - Math.exp(-dt * (on ? 12 : 4.2)), was = q.position.x; if (!paws) goal.y += wave * Math.sin(clock * 1.4 + u.seed) * .06; if (paws && Math.abs(goal.x - q.position.x) > .35) goal.y += .35; q.position.lerp(goal, first ? 1 : s); const pace1 = Math.min(1, Math.abs(q.position.x - was) / Math.max(dt, .001) * .8); u.step = (u.step || 0) + pace1 * dt * 9; u.walk = to(u.walk || 0, pace1, Math.min(1, dt * 8)); u.lean += (paws ? -u.lean : (q.position.x - was) / Math.max(dt, .001) * -.09 - u.lean) * .15; q.rotation.z = Math.max(-.5, Math.min(.5, u.lean));
          const spent = night && !x.act, sz = (x.caught ? .5 : x.aboard || thing ? .62 : on ? .98 : 1) * (1 + (still ? 0 : u.pop * .16)); q.scale.setScalar(q.scale.x + (sz - q.scale.x) * Math.min(1, s * 1.6)); turn(q, wave * (Math.sin(clock * .3 + u.seed) * .45) + (goal.x > .5 ? -.15 - u.yaw : .15 + u.yaw), Math.min(1, dt * 4)); u.u.uAlpha.value = to(u.u.uAlpha.value, x.caught ? .55 : x.hidden ? .3 : thing ? .5 : on ? .55 : spent ? .7 : .93, Math.min(1, dt * 5)); u.u.uGlow.value = to(u.u.uGlow.value, spent ? .55 : 1 + u.pop * .8, Math.min(1, dt * 6)); u.u.uWild.value = still ? .0001 : u.wild; aimPose(q, drift(q, { t: (still ? 0 : clock) + u.seed, pop: still ? 0 : u.pop, spent, caught: !!x.caught, step: u.step, walk: still ? 0 : u.walk, happy: g.ghosts.some(y => y !== x && y.room === x.room) }), first ? 1 : 1 - Math.exp(-dt * 8));
          if (lit < 8) { L[lit].set(q.position.x, q.position.y + 1.1 * q.scale.x, q.position.z + .35, (x.hidden ? .25 : spent ? .5 : 1.15) * (1 + u.pop * 1.6) * (night ? 1 : .8)); col.set(TINT[x.id]); U.GC.value[lit].set(...(LIGHT[x.id] || [col.r * .55, col.g * .8, col.b * 1.15])); U.GR.value[lit] = nearest(q.position) + 1; lit++; }
        }
        for (; lit < 8; lit++) L[lit].w = 0; for (const [id, q] of ghosts) if (!live2.has(id)) { drop(q); ghosts.delete(id); }
        // The next ghosts to come wait on the roof as dark shapes against the moon.
        const next = g.phase === 'evening' ? S.openRites(g) : []; CALLERS.forEach((c, k) => { const id = next[k] || '', w = waiting[k]; if (w && w.userData.id !== id) { drop(w); waiting[k] = null; } if (id && !waiting[k]) { const q = waiting[k] = ghost(id); q.userData.u.uDim.value = 1; q.userData.u.uFree.value = 1; q.position.copy(at(c)); scene.add(q); } const q = waiting[k]; if (q) { q.position.y = c[2] + wave * Math.sin(clock * 1.1 + k * 2) * .05; q.rotation.y = .3 * Math.sin(clock * .25 + k) * wave + q.userData.yaw; q.userData.u.uWild.value = still ? .0001 : q.userData.wild; aimPose(q, drift(q, { t: (still ? 0 : clock) + k * 9, pop: 0 }), 1); } });

        bits = bits.filter(b => { b.t += dt; if (b.t > .95) return false; b.v.y -= dt * 2.2; b.p.addScaledVector(b.v, dt); dot(b.p.x, b.p.y, b.p.z, b.hex, (1 - b.t / .95) * .95, b.s * 1.6); return true; });
        if (g.phase !== 'dawn' && level > 0) for (let n = 0; n < 26; n++) { const s = n * 12.99, side = n % 2 ? 1 : -1, x = side * (9 + (n * 1.7 % 9)) + wave * Math.sin(clock * .3 + n) * .6; dot(x, .5 + (n % 5) * .3 + wave * Math.sin(clock * .7 + s) * .25, 0, 0xc8ff7a, Math.max(0, Math.sin(clock * 1.3 * wave + s)) * .8, .12); }
        dg.setDrawRange(0, used); for (const a of ['position', 'tint', 'size']) dg.attributes[a].needsUpdate = true; mist.forEach((q, i) => { q.position.x = q.userData.x + wave * Math.sin(clock * .06 + i * 1.7) * 2.5; q.material.uniforms.uA.value = (g.phase === 'dawn' ? .16 : .08) * (1 + .3 * Math.sin(clock * .2 * wave + i)); });
        first = false; if (level > 0) composer.render(); else gl.render(scene, cam);
      }
    };
  };
})();

// All drawings are simple shapes written by hand in code. Every kind has its own outline, so colour is never the only clue.
(function () {
  const svg = (body, box) => `<svg viewBox="${box || '0 0 48 48'}" aria-hidden="true" focusable="false">${body}</svg>`;
  const item = { gloves: '<path d="M12 44V20a3 3 0 0 1 6 0V9a3 3 0 0 1 6 0v9a3 3 0 0 1 6 0v3a3 3 0 0 1 6 0v23z" class="o1"/>', spectacles: '<circle cx="14" cy="25" r="9" class="ring"/><circle cx="34" cy="25" r="9" class="ring"/>', flask: '<path d="M19 5h10v10l9 24a4 4 0 0 1-4 5H14a4 4 0 0 1-4-5l9-24z" class="pg"/><path d="M14 32h20l3 10H11z" class="o2"/>', lamp: '<path d="M15 14h18l3 24H12z" class="pgold"/><path d="M17 14a7 7 0 0 1 14 0M10 40h28" class="line2"/>', crystal: '<circle cx="24" cy="20" r="15" class="g"/><path d="M12 44l4-10h16l4 10z" class="o1"/>' };
  window.Art = {
    item: Object.fromEntries(Object.entries(item).map(([k, v]) => [k, svg(v)])),
    house: svg('<path d="M4 24L24 6l20 18z" class="o2"/><rect x="9" y="24" width="30" height="19" class="o1"/><rect x="20" y="30" width="8" height="13" class="o3"/>'),
    wisp: svg('<path d="M24 5c3 9 13 13 13 24a13 13 0 0 1-26 0c0-7 5-9 6-15 3 2 4 4 4 7 3-4 4-9 3-16z" class="w"/>'),
    icon: {
      wish: svg('<path d="M24 4l6 14 15 1-12 10 4 15-13-8-13 8 4-15L3 19l15-1z" class="i"/>'), stair: svg('<path d="M6 42h9v-8h9v-8h9v-8h9" class="line2"/><path d="M8 20A17 17 0 0 1 30 6M30 6l-8-2M30 6l-3 8" class="line2"/>'),
      zoomIn: svg('<circle cx="20" cy="20" r="14" class="ring"/><path d="M31 31l12 12M13 20h14M20 13v14" class="line2"/>'), zoomOut: svg('<circle cx="20" cy="20" r="14" class="ring"/><path d="M31 31l12 12M13 20h14" class="line2"/>'),
      pause: svg('<path d="M14 9h7v30h-7zM27 9h7v30h-7z" class="i"/>'), play: svg('<path d="M14 7l25 17-25 17z" class="i"/>'), menu: svg('<path d="M8 11h32v5H8zM8 22h32v5H8zM8 33h32v5H8z" class="i"/>'),
      lights: svg('<path d="M24 5a13 13 0 0 1 7 24v5H17v-5a13 13 0 0 1 7-24zM18 37h12v5H18z" class="i"/>'), dread: svg('<path d="M24 5c10 0 16 7 16 16 0 6-3 9-6 11v10H14V32c-3-2-6-5-6-11C8 12 14 5 24 5z" class="i"/><circle cx="18" cy="22" r="4" class="e"/><circle cx="30" cy="22" r="4" class="e"/>'),
      love: svg('<path d="M24 41C4 27 6 9 16 9c5 0 7 4 8 6 1-2 3-6 8-6 10 0 12 18-8 32z" class="h1"/>'), hate: svg('<path d="M11 6l13 13L37 6l5 5-13 13 13 13-5 5-13-13-13 13-5-5 13-13L6 11z" class="h2"/>'),
      fright: svg('<path d="M27 3L9 27h12l-3 18 21-26H26z" class="i"/>'), speed: svg('<circle cx="24" cy="26" r="17" class="ring"/><path d="M24 15v11l8 5M18 4h12" class="line2"/>'), grip: svg('<path d="M12 24V12a3 3 0 0 1 6 0V8a3 3 0 0 1 6 0v2a3 3 0 0 1 6 0v4a3 3 0 0 1 6 0v16c0 9-5 14-13 14-7 0-9-4-15-14 1-4 3-5 4-6z" class="i"/>'),
      dark: svg('<path d="M31 5a19 19 0 1 0 12 27A16 16 0 0 1 31 5z" class="i"/>'), cold: svg('<path d="M24 4v40M7 14l34 20M41 14L7 34M18 7l6 6 6-6M18 41l6-6 6 6" class="line2"/>'), damp: svg('<path d="M24 4c8 12 14 19 14 27a14 14 0 0 1-28 0c0-8 6-15 14-27z" class="i"/>'),
      quiet: svg('<path d="M10 34h28c-4-4-4-8-4-14a10 10 0 0 0-20 0c0 6 0 10-4 14zM20 38h8a4 4 0 0 1-8 0z" class="i"/><path d="M6 6l36 36" class="ring"/>'), dusty: svg('<path d="M4 4l40 40M4 4v36M4 4h36M4 18c8 0 14-6 14-14M4 31c15 0 27-12 27-27" class="line2"/>'),
      scare: svg('<path d="M24 4c11 0 17 8 17 18v22l-7-6-5 6-5-6-5 6-5-6-7 6V22C7 12 13 4 24 4z" class="i"/><circle cx="17" cy="19" r="4" class="e"/><circle cx="31" cy="19" r="4" class="e"/><ellipse cx="24" cy="29" rx="4" ry="6" class="e"/>'), whisper: svg('<path d="M8 20c6 0 10-4 10-10v28c0-6-4-10-10-10zM25 17c4 4 4 10 0 14M31 11c8 7 8 19 0 26M38 6c11 10 11 26 0 36" class="line2"/>'),
      enter: svg('<rect x="22" y="8" width="20" height="32" rx="2" class="ring"/><path d="M4 24h22M18 15l9 9-9 9" class="line2"/>'), leave: svg('<rect x="6" y="8" width="20" height="32" rx="2" class="ring"/><path d="M18 24h24M34 15l9 9-9 9" class="line2"/>'), ride: svg('<circle cx="24" cy="12" r="8" class="i"/><path d="M8 44c0-14 6-21 16-21s16 7 16 21z" class="i"/>'),
      trick: svg('<path d="M24 3l6 15 15 6-15 6-6 15-6-15L3 24l15-6z" class="i"/>'), rest: svg('<path d="M8 10h16L8 28h16M28 22h13L28 38h13" class="line2"/>'), leadOut: svg('<path d="M10 5h28v38H10z" class="ring"/><circle cx="31" cy="25" r="3" class="i"/>'), shake: svg('<path d="M4 24l7-12 8 24 8-24 8 24 9-12" class="line2"/>'), duet: svg('<circle cx="17" cy="24" r="12" class="ring"/><circle cx="31" cy="24" r="12" class="ring"/>'),
      go: svg('<path d="M5 24h34M27 11l13 13-13 13" class="line2"/>'), eye: svg('<path d="M3 24c10-16 32-16 42 0-10 16-32 16-42 0z" class="ring"/><circle cx="24" cy="24" r="6" class="i"/>'), paint: svg('<path d="M6 6h30v12H6zM36 12h7v12H24v8" class="line2"/><path d="M20 30h8v14h-8z" class="i"/>'), net: svg('<circle cx="19" cy="19" r="14" class="ring"/><path d="M29 29l14 14M10 14h18M10 24h18M14 10v18M24 10v18" class="line2"/>'), lock: svg('<rect x="9" y="21" width="30" height="22" rx="3" class="i"/><path d="M15 21v-6a9 9 0 0 1 18 0v6" class="line2"/>'),
      whisperStat: svg('<path d="M6 9h36v24H22L12 43V33H6z" class="i"/>'), veil: svg('<path d="M24 4L6 14v12c0 10 8 16 18 19 10-3 18-9 18-19V14z" class="ring"/>'), will: svg('<path d="M24 4c3 9 13 13 13 24a13 13 0 0 1-26 0c0-7 5-9 6-15 3 2 4 4 4 7 3-4 4-9 3-16z" class="i"/>'),
      crate: svg('<rect x="6" y="9" width="36" height="31" rx="3" class="o1"/><path d="M6 19h36M24 9v31" class="line"/>')
    },
    object: {
      boiler: svg('<rect x="9" y="12" width="30" height="30" rx="9" class="o1"/><path d="M20 12V4h8v8" class="o2"/><circle cx="24" cy="29" r="8" class="o3"/><path d="M19 26h10M19 31h10" class="line"/>'),
      bell: svg('<path d="M9 37c5-5 5-10 5-17a10 10 0 0 1 20 0c0 7 0 12 5 17z" class="o1"/><path d="M20 10a4 4 0 0 1 8 0" class="o2"/><circle cx="24" cy="40" r="4" class="o3"/>'),
      dollhouse: svg('<path d="M5 22L24 5l19 17z" class="o2"/><rect x="9" y="22" width="30" height="21" class="o1"/><rect x="14" y="27" width="7" height="7" class="o3"/><rect x="27" y="27" width="7" height="7" class="o3"/>'),
      bookcase: svg('<rect x="7" y="5" width="34" height="38" rx="2" class="o1"/><path d="M11 9h26v9H11zM11 21h26v9H11zM11 33h26v7H11z" class="o3"/><path d="M15 9v9M20 9v9M27 9v9M17 21v9M24 21v9M31 21v9" class="line"/>'),
      trunk: svg('<path d="M6 24a10 12 0 0 1 10-12h16a10 12 0 0 1 10 12z" class="o2"/><rect x="6" y="24" width="36" height="17" rx="2" class="o1"/><rect x="21" y="21" width="6" height="8" class="o3"/>'),
      bed: svg('<rect x="9" y="5" width="30" height="38" rx="3" class="o1"/><rect x="13" y="8" width="22" height="9" rx="3" class="o3"/><path d="M9 22h30v18a3 3 0 0 1-3 3H12a3 3 0 0 1-3-3z" class="o2"/>'),
      mirror: svg('<ellipse cx="24" cy="24" rx="14" ry="19" class="o1"/><ellipse cx="24" cy="24" rx="10" ry="15" class="o3"/><path d="M19 30l9-13" class="line"/>'),
      clock: svg('<rect x="12" y="4" width="24" height="40" rx="3" class="o1"/><circle cx="24" cy="16" r="8" class="o3"/><path d="M24 11v5l4 3" class="line"/><circle cx="24" cy="35" r="4" class="o2"/>'),
      stove: svg('<rect x="7" y="7" width="34" height="34" rx="3" class="o1"/><circle cx="17" cy="17" r="6" class="o2"/><circle cx="31" cy="17" r="6" class="o2"/><circle cx="17" cy="31" r="6" class="o2"/><circle cx="31" cy="31" r="6" class="o2"/>'),
      portrait: svg('<rect x="8" y="5" width="32" height="38" rx="2" class="o1"/><rect x="13" y="10" width="22" height="28" class="o3"/><circle cx="24" cy="20" r="5" class="o2"/><path d="M15 38c0-8 4-11 9-11s9 3 9 11z" class="o2"/>'),
      piano: svg('<path d="M6 40V16C6 8 14 5 22 8s6 12 20 12v20z" class="o1"/><rect x="6" y="33" width="36" height="8" class="o3"/><path d="M12 33v5M18 33v5M24 33v5M30 33v5M36 33v5" class="line"/>')
    },
    ghost: {
      glim: svg('<path d="M26 3c1 10 13 15 11 28a13 13 0 0 1-26 0c0-9 13-14 15-28z" class="g"/><path d="M25 22c1 5 6 7 5 13a6 6 0 0 1-12 0c0-5 6-7 7-13z" class="w"/>'),
      cinder: svg('<path d="M12 18C4 16 3 7 9 4c0 6 5 7 9 9h12c4-2 9-3 9-9 6 3 5 12-3 14l3 25H9z" class="g"/><circle cx="18" cy="20" r="3" class="e"/><circle cx="30" cy="20" r="3" class="e"/><circle cx="24" cy="34" r="7" class="pgold"/><path d="M21 28v12M27 28v12" class="el"/>'),
      biscuit: svg('<path d="M3 22l8-8 4-8 5 7 4 8h15l6-8-2 14v17h-6V32H23v12h-6V30l-7-4z" class="g"/><circle cx="14" cy="17" r="2.5" class="e"/>'),
      tatter: svg('<path d="M24 2c9 5 11 13 12 20l7 22-7-5-5 6-7-6-7 6-5-6-7 5 7-22C13 15 15 7 24 2z" class="g"/><path d="M24 9c5 3 6 8 6 14H18c0-6 1-11 6-14z" class="e"/><circle cx="21" cy="18" r="1.6" class="g"/><circle cx="27" cy="18" r="1.6" class="g"/>'),
      tiny: svg('<path d="M12 14l4-9 4 7h8l5-8 3 10 8 6 2 14-6 9H8l-6-9 2-14z" class="g"/><path d="M13 21l9 4M35 21l-9 4" class="el"/><circle cx="18" cy="26" r="2.6" class="e"/><circle cx="30" cy="26" r="2.6" class="e"/><path d="M15 34l3-3 3 3 3-3 3 3 3-3 3 3v4H15z" class="e"/>'),
      murmur: svg('<path d="M10 42V22a14 14 0 0 1 28 0v20l-5-4-4 4-5-4-5 4-4-4z" class="g"/><circle cx="19" cy="21" r="2.5" class="e"/><circle cx="29" cy="21" r="2.5" class="e"/><path d="M19 29q5 4 10 0" class="el"/>'),
      knocker: svg('<path d="M8 42V14h32v28l-6-4-5 4-5-4-5 4-5-4z" class="g"/><circle cx="18" cy="23" r="3" class="e"/><circle cx="30" cy="23" r="3" class="e"/><rect x="18" y="30" width="12" height="4" class="e"/>'),
      chill: svg('<path d="M24 4l16 38-7-4-4 5-5-5-5 5-4-5-7 4z" class="g"/><circle cx="20" cy="26" r="2.5" class="e"/><circle cx="28" cy="26" r="2.5" class="e"/><path d="M20 33h8" class="el"/>'),
      shade: svg('<path d="M24 3c14 6 17 20 14 40l-6-6-8 7-8-7-6 6C7 23 10 9 24 3z" class="g"/><path d="M14 20l8 5M34 20l-8 5" class="el"/><ellipse cx="24" cy="33" rx="4" ry="5" class="e"/>')
    },
    person: {
      mover: svg('<ellipse cx="24" cy="28" rx="17" ry="11" class="p1"/><rect x="14" y="12" width="20" height="20" rx="4" class="p2"/><path d="M14 16h20" class="pl"/>'),
      sceptic: svg('<ellipse cx="24" cy="28" rx="17" ry="11" class="p1"/><circle cx="24" cy="22" r="11" class="p2"/><circle cx="19" cy="22" r="4" class="pg"/><circle cx="29" cy="22" r="4" class="pg"/>'),
flipper: svg('<ellipse cx="24" cy="28" rx="17" ry="11" class="p3"/><path d="M12 24a12 12 0 0 1 24 0z" class="pgold"/><path d="M9 24h30" class="pl"/>'),
      hunter: svg('<ellipse cx="24" cy="28" rx="17" ry="11" class="p4"/><circle cx="24" cy="21" r="10" class="p2"/><path d="M13 20h22" class="pl"/><circle cx="24" cy="20" r="5" class="w"/>'),
      psychic: svg('<ellipse cx="24" cy="28" rx="17" ry="11" class="p5"/><circle cx="24" cy="22" r="10" class="p2"/><path d="M14 18c4-10 16-10 20 0" class="p5"/><circle cx="24" cy="38" r="5" class="pg"/>')
    }
  };
})();

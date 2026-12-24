// All drawings are simple shapes written by hand in code. Every kind has its own outline, so colour is never the only clue.
(function () {
  const svg = (body, box) => `<svg viewBox="${box || '0 0 48 48'}" aria-hidden="true" focusable="false">${body}</svg>`;
  window.Art = {
    house: svg('<path d="M4 24L24 6l20 18z" class="o2"/><rect x="9" y="24" width="30" height="19" class="o1"/><rect x="20" y="30" width="8" height="13" class="o3"/>'),
    wisp: svg('<path d="M24 5c3 9 13 13 13 24a13 13 0 0 1-26 0c0-7 5-9 6-15 3 2 4 4 4 7 3-4 4-9 3-16z" class="w"/>'),
    icon: {
      pause: svg('<path d="M14 9h7v30h-7zM27 9h7v30h-7z" class="i"/>'), play: svg('<path d="M14 7l25 17-25 17z" class="i"/>'), menu: svg('<path d="M8 11h32v5H8zM8 22h32v5H8zM8 33h32v5H8z" class="i"/>'),
      lights: svg('<path d="M24 5a13 13 0 0 1 7 24v5H17v-5a13 13 0 0 1 7-24zM18 37h12v5H18z" class="i"/>'), dread: svg('<path d="M24 5c10 0 16 7 16 16 0 6-3 9-6 11v10H14V32c-3-2-6-5-6-11C8 12 14 5 24 5z" class="i"/><circle cx="18" cy="22" r="4" class="e"/><circle cx="30" cy="22" r="4" class="e"/>'),
      love: svg('<path d="M24 41C4 27 6 9 16 9c5 0 7 4 8 6 1-2 3-6 8-6 10 0 12 18-8 32z" class="h1"/>'), hate: svg('<path d="M11 6l13 13L37 6l5 5-13 13 13 13-5 5-13-13-13 13-5-5 13-13L6 11z" class="h2"/>'),
      fright: svg('<path d="M27 3L9 27h12l-3 18 21-26H26z" class="i"/>'), speed: svg('<circle cx="24" cy="26" r="17" class="ring"/><path d="M24 15v11l8 5M18 4h12" class="line2"/>'), grip: svg('<path d="M12 24V12a3 3 0 0 1 6 0V8a3 3 0 0 1 6 0v2a3 3 0 0 1 6 0v4a3 3 0 0 1 6 0v16c0 9-5 14-13 14-7 0-9-4-15-14 1-4 3-5 4-6z" class="i"/>'),
      crate: svg('<rect x="6" y="9" width="36" height="31" rx="3" class="o1"/><path d="M6 19h36M24 9v31" class="line"/>')
    },
    object: {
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
      murmur: svg('<path d="M10 42V22a14 14 0 0 1 28 0v20l-5-4-4 4-5-4-5 4-4-4z" class="g"/><circle cx="19" cy="21" r="2.5" class="e"/><circle cx="29" cy="21" r="2.5" class="e"/><path d="M19 29q5 4 10 0" class="el"/>'),
      knocker: svg('<path d="M8 42V14h32v28l-6-4-5 4-5-4-5 4-5-4z" class="g"/><circle cx="18" cy="23" r="3" class="e"/><circle cx="30" cy="23" r="3" class="e"/><rect x="18" y="30" width="12" height="4" class="e"/>'),
      chill: svg('<path d="M24 4l16 38-7-4-4 5-5-5-5 5-4-5-7 4z" class="g"/><circle cx="20" cy="26" r="2.5" class="e"/><circle cx="28" cy="26" r="2.5" class="e"/><path d="M20 33h8" class="el"/>'),
      shade: svg('<path d="M24 3c14 6 17 20 14 40l-6-6-8 7-8-7-6 6C7 23 10 9 24 3z" class="g"/><path d="M14 20l8 5M34 20l-8 5" class="el"/><ellipse cx="24" cy="33" rx="4" ry="5" class="e"/>')
    },
    person: {
      mover: svg('<ellipse cx="24" cy="28" rx="17" ry="11" class="p1"/><rect x="14" y="12" width="20" height="20" rx="4" class="p2"/><path d="M14 16h20" class="pl"/>'),
      sceptic: svg('<ellipse cx="24" cy="28" rx="17" ry="11" class="p1"/><circle cx="24" cy="22" r="11" class="p2"/><circle cx="19" cy="22" r="4" class="pg"/><circle cx="29" cy="22" r="4" class="pg"/>'),
      cleanser: svg('<ellipse cx="24" cy="28" rx="17" ry="11" class="p1"/><path d="M24 8l12 22H12z" class="p2"/><circle cx="24" cy="24" r="3" class="pg"/>')
    }
  };
})();

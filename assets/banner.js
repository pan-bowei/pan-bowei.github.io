{
  /* ---------- SETTINGS: change these numbers ---------- */
  const SET = {
    background: 'servers', // 'servers', 'blocks' or 'lights'
    density: 9000,        // smaller number = more stars
    maxStars: 160,
    speed: 0.25,          // drifting speed
    linkDistance: 120,    // how close two stars must be to get a line
    nodes: 7,             // stars in the PBFT group (3f + 1, so 4, 7 or 10)
    ring: 130,            // size of the group while the nodes talk
    gather: 34,           // size of the group after commit
    pace: 1,              // 2 = twice as slow, 0.5 = twice as fast
    autoPlay: true,       // also run when there is no mouse
    star: '255,255,255',  // star colour (red,green,blue)
    accent: '255,179,161' // colour of some stars
  };

  const banner = document.getElementById('banner');
  const canvas = banner.querySelector('.stars');
  const ctx = canvas.getContext('2d');
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const mouse = { x: 0, y: 0, on: false };
  const steps = [...banner.querySelectorAll('.steps li')];

  /* ---------- PBFT ROUND: name, time in ms, message colour ---------- */
  const PHASES = [
    { name: 'form',        ms: 1000 },                        // stars take their places
    { name: 'pre-prepare', ms: 1300, color: '255,179,122' },  // primary -> every replica
    { name: 'prepare',     ms: 1700, color: '143,199,255' },  // every replica -> all the others
    { name: 'commit',      ms: 1900, color: '143,240,189' },  // everyone -> everyone, moving to the mouse
    { name: 'done',        ms: 1300, color: '143,240,189' },  // agreed: together at the mouse
    { name: 'free',        ms: 1100 }                         // drift away, then start again
  ];
  let group = [], primary = null, phase = 0, clock = 0, center = { x: 0, y: 0 };
  let W = 0, H = 0, stars = [], frame = 0, last = 0;

  function makeStar() {
    const angle = Math.random() * Math.PI * 2;
    const speed = SET.speed * (0.4 + Math.random());
    return {
      x: Math.random() * W, y: Math.random() * H,
      dx: Math.cos(angle) * speed, dy: Math.sin(angle) * speed, // normal drift
      vx: 0, vy: 0,                                             // extra speed from the mouse
      r: 0.8 + Math.random() * 1.6,
      color: Math.random() < 0.18 ? SET.accent : SET.star
    };
  }

  function resize() {
    if (!banner.clientWidth) return;   // hidden page
    const oldW = W, oldH = H;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = banner.clientWidth;
    H = banner.clientHeight;
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    drawBack();
    if (oldW && oldH) for (const s of stars) { s.x *= W / oldW; s.y *= H / oldH; }
    const count = Math.min(SET.maxStars, Math.round(W * H / SET.density));
    while (stars.length < count) stars.push(makeStar());
    stars.length = count;
    if (group.some(s => !stars.includes(s))) { letGo(); setPhase(5); } // a node was removed: start again
    draw();
  }

  /* ---------- BACKGROUND: drawn once, so it costs nothing while the stars move ---------- */
  const back = banner.querySelector('.bg');
  const g = back.getContext('2d');
  const GLOW = ['143,199,255', '143,199,255', '110,120,255', '255,179,122', '143,240,189', '255,90,130'];
  let seed = 1;
  const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647; // same picture every time
  const glow = () => GLOW[Math.floor(rnd() * GLOW.length)];

  function shape(points, fill, stroke) {
    g.beginPath();
    points.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y));
    g.closePath();
    if (fill) { g.fillStyle = fill; g.fill(); }
    if (stroke) { g.strokeStyle = stroke; g.stroke(); }
  }
  function disc(x, y, radius, color, alpha) {
    g.fillStyle = `rgba(${color},${alpha})`;
    g.beginPath();
    g.arc(x, y, radius, 0, Math.PI * 2);
    g.fill();
  }
  function haze(x, y, radius, color, alpha) {
    const grad = g.createRadialGradient(x, y, 0, x, y, radius);
    grad.addColorStop(0, `rgba(${color},${alpha})`);
    grad.addColorStop(1, `rgba(${color},0)`);
    g.fillStyle = grad;
    g.fillRect(0, 0, W, H);
  }

  const SCENES = {
    servers() {
      const vx = W * (W > 800 ? 0.72 : 0.6), vy = H * 0.46, wide = Math.max(W, H) * 0.62, tall = H * 0.95;
      const at = (side, z, v) => [vx + side * wide / z, vy + v * tall / z]; // v: -1 top, 1 floor
      haze(vx, vy, H * 0.9, '70,90,220', 0.35);
      for (let z = 7; z > 0.75; z /= 1.22) {
        const z2 = z / 1.22, near = 1 / z;
        for (const side of [-1, 1]) {
          shape([at(side, z, -1), at(side, z2, -1), at(side, z2, 0.8), at(side, z, 0.8)],
            `rgb(${10 + 8 / z},${11 + 9 / z},${26 + 20 / z})`, 'rgba(120,150,255,0.22)');
          for (let row = 0; row < 26; row++) {
            const v = -0.94 + row * 0.066;
            for (let col = 0; col < 7; col++) {
              if (rnd() > 0.42) continue;
              const k = 0.1 + col * 0.12, za = 1 / (1 / z + (1 / z2 - 1 / z) * k), zb = 1 / (1 / z + (1 / z2 - 1 / z) * (k + 0.07));
              const h = 0.022;
              shape([at(side, za, v), at(side, zb, v), at(side, zb, v + h), at(side, za, v + h)], `rgba(${glow()},${0.25 + 0.4 * rnd()})`);
            }
          }
          // light strip on the floor
          shape([at(side, z, 0.82), at(side, z2, 0.82), at(side, z2, 0.85), at(side, z, 0.85)], `rgba(143,199,255,${0.35 + 0.2 * near})`);
        }
      }
      for (let i = 0; i < 26; i++) disc(rnd() * W, rnd() * H, 8 + rnd() * 22, glow(), 0.05 + rnd() * 0.08);
    },
    blocks() {
      haze(W * 0.8, H * 0.25, H, '80,70,210', 0.32);
      haze(W * 0.3, H, H * 0.8, '200,90,60', 0.16);
      const cube = (x, y, a, color, alpha) => {
        const w = a * 0.87, h = a * 0.5, edge = `rgba(${color},${alpha})`;
        shape([[x, y - a], [x + w, y - h], [x, y], [x - w, y - h]], `rgba(${color},${alpha * 0.32})`, edge);
        shape([[x - w, y - h], [x, y], [x, y + a], [x - w, y + h]], `rgba(${color},${alpha * 0.16})`, edge);
        shape([[x + w, y - h], [x, y], [x, y + a], [x + w, y + h]], `rgba(${color},${alpha * 0.07})`, edge);
      };
      for (let row = 0; row < 5; row++) {              // rows of linked blocks, larger at the front
        const a = 20 + row * 15, step = a * 3.1, y0 = H * (0.02 + row * 0.24), alpha = 0.3 + row * 0.06;
        g.lineWidth = 1.5;
        for (let x = -rnd() * step, i = 0; x < W + step; x += step, i++) {
          const y = y0 + x * 0.16;
          g.strokeStyle = `rgba(143,199,255,${alpha * 0.8})`;
          g.beginPath(); g.moveTo(x + a * 0.87, y + a * 0.14); g.lineTo(x + step - a * 0.87, y + step * 0.16 - a * 0.14); g.stroke();
          cube(x, y, a, glow(), alpha);
        }
      }
    },
    lights() {
      haze(W * 0.85, H * 0.15, H * 0.9, '190,80,50', 0.3);
      haze(W * 0.55, H * 0.6, H * 0.8, '60,80,200', 0.3);
      for (let i = 0; i < 170; i++) {                  // two diagonal streams of blurred lights
        const p = rnd(), lane = i % 2, off = (rnd() + rnd() - 1) * H * 0.3;
        const x = W * (lane ? 0.35 + p * 0.75 : -0.05 + p * 0.7), y = H * (lane ? 0.05 + p * 0.8 : 0.95 - p * 0.9) + off;
        const radius = 3 + rnd() * rnd() * 34, color = glow(), alpha = 0.1 + rnd() * 0.24;
        disc(x, y, radius, color, alpha);
        g.strokeStyle = `rgba(${color},${alpha})`;
        g.stroke();
      }
    }
  };
  function drawBack() {
    back.width = W;
    back.height = H;
    seed = 77;
    SCENES[SET.background]();
    for (const b of banner.querySelectorAll('.pick button')) b.setAttribute('aria-pressed', b.dataset.bg === SET.background);
  }
  for (const b of banner.querySelectorAll('.pick button')) b.addEventListener('click', () => { SET.background = b.dataset.bg; drawBack(); });

  const ease = p => p * p * (3 - 2 * p);
  const progress = () => Math.min(clock / (PHASES[phase].ms * SET.pace), 1);
  const active = () => mouse.on || SET.autoPlay;

  function setPhase(i) {
    phase = i;
    clock = 0;
    const lit = Math.min(i, 3);   // 'done' keeps Commit lit
    steps.forEach((el, k) => el.classList.toggle('on', group.length > 0 && i < 5 && k === lit - 1));
  }

  // a new round: the stars nearest to the center become the nodes
  function newRound() {
    if (!stars.length) return;
    const near = s => Math.hypot(s.x - center.x, s.y - center.y);
    group = [...stars].sort((a, b) => near(a) - near(b)).slice(0, SET.nodes);
    primary = group[0];                       // the nearest star is the leader, it sits at the mouse
    const ring = group.slice(1);              // the others stand around it
    // places on the ring follow each star's own direction, so paths do not cross
    ring.sort((a, b) => Math.atan2(a.y - center.y, a.x - center.x) - Math.atan2(b.y - center.y, b.x - center.x));
    const a0 = Math.atan2(ring[0].y - center.y, ring[0].x - center.x);
    ring.forEach((s, i) => { s.slot = a0 + i / ring.length * Math.PI * 2; });
    primary.slot = Math.random() * Math.PI * 2; // direction it leaves in after the round
    setPhase(0);
  }

  function letGo() {
    for (const s of group) { s.vx = Math.cos(s.slot) * 5; s.vy = Math.sin(s.slot) * 5; }
    group = [];
  }

  function pbft(t) {
    if (mouse.on) { center.x = mouse.x; center.y = mouse.y; }
    else if (W > 800) { center.x = W * 0.78; center.y = H * 0.5; }
    else { center.x = W * 0.5; center.y = H * 0.76; }

    if (!active()) { if (group.length) { letGo(); setPhase(5); } return; }
    if (!group.length && phase !== 5) newRound();

    clock += t * 16.7;
    if (progress() >= 1) {
      if (phase === 5) newRound();
      else { if (phase === 4) letGo(); setPhase(phase + 1); }
    }
    const big = Math.min(SET.ring, W * 0.32, H * 0.38);
    const size = phase < 3 ? big : phase === 3 ? big + (SET.gather - big) * ease(progress()) : SET.gather;
    const follow = 1 - Math.pow(0.92, t);
    const stick = phase === 0 ? follow : 1 - Math.pow(0.55, t); // the leader stays close to the mouse
    for (const s of group) {
      const far = s === primary ? 0 : size, f = s === primary ? stick : follow;
      s.x += (center.x + Math.cos(s.slot) * far - s.x) * f;
      s.y += (center.y + Math.sin(s.slot) * far - s.y) * f;
    }
  }

  function send(from, to, color, p) {
    line(from.x, from.y, to.x, to.y, color, 0.22);
    ctx.fillStyle = `rgb(${color})`;
    ctx.beginPath();
    ctx.arc(from.x + (to.x - from.x) * p, from.y + (to.y - from.y) * p, 2, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawPbft() {
    if (!group.length) return;
    const { name, color } = PHASES[phase], p = ease(progress());
    if (name === 'pre-prepare' || name === 'prepare' || name === 'commit') {
      for (const a of group) {
        if (name === 'pre-prepare' && a !== primary) continue;  // only the primary speaks
        if (name === 'prepare' && a === primary) continue;      // only the replicas speak
        for (const b of group) if (a !== b) send(a, b, color, p);
      }
    }
    if (name === 'done') {
      for (const s of group) line(s.x, s.y, center.x, center.y, color, 0.7 * (1 - p));
      ctx.strokeStyle = `rgba(${color},${0.8 * (1 - p)})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(center.x, center.y, SET.gather + 150 * p, 0, Math.PI * 2);
      ctx.stroke();
      ctx.lineWidth = 0.8;
    }
    for (const s of group) {
      if (s === primary) {                    // soft glow, so the arrow does not hide the leader
        ctx.fillStyle = `rgba(${PHASES[1].color},0.25)`;
        ctx.beginPath();
        ctx.arc(s.x, s.y, 15, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = `rgb(${s === primary ? PHASES[1].color : color || SET.star})`;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s === primary ? 7 : 3.6, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function move(t) {
    pbft(t);
    for (const s of stars) {
      if (group.includes(s)) continue;   // PBFT nodes are moved above
      const slow = Math.pow(0.94, t);
      s.vx *= slow;
      s.vy *= slow;
      s.x += (s.dx + s.vx) * t;
      s.y += (s.dy + s.vy) * t;
      if (s.x < 0) { s.x = 0; s.dx = Math.abs(s.dx); }
      if (s.x > W) { s.x = W; s.dx = -Math.abs(s.dx); }
      if (s.y < 0) { s.y = 0; s.dy = Math.abs(s.dy); }
      if (s.y > H) { s.y = H; s.dy = -Math.abs(s.dy); }
    }
  }

  function line(ax, ay, bx, by, color, alpha) {
    ctx.strokeStyle = `rgba(${color},${alpha})`;
    ctx.beginPath();
    ctx.moveTo(ax, ay);
    ctx.lineTo(bx, by);
    ctx.stroke();
  }

  function draw() {
    ctx.clearRect(0, 0, W, H);
    ctx.lineWidth = 0.8;
    for (let i = 0; i < stars.length; i++) {
      const a = stars[i];
      for (let j = i + 1; j < stars.length; j++) {
        const b = stars[j];
        const d = Math.hypot(a.x - b.x, a.y - b.y);
        if (d < SET.linkDistance) line(a.x, a.y, b.x, b.y, SET.star, 0.28 * (1 - d / SET.linkDistance));
      }
      ctx.fillStyle = `rgba(${a.color},0.9)`;
      ctx.beginPath();
      ctx.arc(a.x, a.y, a.r, 0, Math.PI * 2);
      ctx.fill();
    }
    drawPbft();
  }

  function loop(now) {
    const t = Math.min((now - last) / 16.7, 3); // same speed on 60Hz and 120Hz screens
    last = now;
    move(t);
    draw();
    frame = requestAnimationFrame(loop);
  }
  function start() { if (!frame && !still) { last = performance.now(); frame = requestAnimationFrame(loop); } }
  function stop()  { cancelAnimationFrame(frame); frame = 0; }

  function track(e) {
    if (!e.clientX && !e.clientY) return;   // some browsers report 0,0 before the pointer has moved
    const box = banner.getBoundingClientRect();
    const entered = !mouse.on;
    mouse.x = e.clientX - box.left;
    mouse.y = e.clientY - box.top;
    mouse.on = true;
    // the background moves a little against the mouse, for depth
    if (!still) back.style.transform = `scale(1.06) translate(${(0.5 - mouse.x / W) * 18}px, ${(0.5 - mouse.y / H) * 18}px)`;
    if (entered && !still) { center.x = mouse.x; center.y = mouse.y; newRound(); }
  }
  function release() { mouse.on = false; if (!still) { letGo(); setPhase(5); } }

  banner.addEventListener('pointermove', track);
  banner.addEventListener('pointerdown', track);
  banner.addEventListener('pointerleave', release);
  banner.addEventListener('pointercancel', release);

  window.setBg = n => { if (SCENES[n] && n !== SET.background) { SET.background = n; if (W) drawBack(); } };

  const sizeWatch = new ResizeObserver(resize);
  sizeWatch.observe(banner);
  // stop working when the banner is scrolled out of view
  const viewWatch = new IntersectionObserver(([e]) => e.isIntersecting ? start() : stop());
  viewWatch.observe(banner);
}

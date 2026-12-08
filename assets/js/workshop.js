import * as THREE from '/assets/vendor/three.min.js';

const { Vector3: V3, Mesh, Group, BoxGeometry: Box, CylinderGeometry: Cyl } = THREE;
const { PI, sin, cos, abs, min, max, hypot, atan2, asin, exp, sign, floor, ceil, round } = Math;
const PW = 14, PD = 11, AZ = 0.42, RR = 0.55, VMAX = 4.2, TURBO = 1.65;
const SPOT = { bench: [-4.4, 1.3, 0.9], qa: [-1.9, -2.9, 0.14], backend: [2.1, -3.1, -0.12], agent: [5, 2, -0.72] };
const OK = new THREE.Color('#2fbf63'), BAD = new THREE.Color('#e5484d');
const RAW = new THREE.Color('#1b2a4c'), STONE = new THREE.Color('#a9c2e4'), DENIM = new THREE.Color('#34507e');
const AMB = new THREE.Color('#e8a33d'), VIO = new THREE.Color('#8f7cf7');
const fmt = (t, a) => t.replace(/\{([a-e])\}/g, (_, k) => a['abcde'.indexOf(k)] ?? '');
const shuffle = (a, r = Math.random) => a.map((x) => [r(), x]).sort((p, q) => p[0] - q[0]).map((p) => p[1]);
const clamp = (v, a, b) => min(b, max(a, v));
const wrap = (a) => atan2(sin(a), cos(a));
const toward = (v, t, s) => (v < t ? min(t, v + s) : max(t, v - s));
const seg = (t, a, d) => clamp((t - a) / d, 0, 1);
const rate = (pts, t) => ({ pts, stars: t.filter((x) => pts >= x).length, next: t.find((x) => pts < x) });
const ease = { back: (k) => 1 + 2.70158 * (k - 1) ** 3 + 1.70158 * (k - 1) ** 2, io: (k) => (k < 0.5 ? 4 * k ** 3 : 1 - (-2 * k + 2) ** 3 / 2) };
const rnd = Math.random;
const seeded = (a) => () => ((a = (a + 0x6d2b79f5) | 0), (a = Math.imul(a ^ (a >>> 15), a | 1)), (a ^= a + Math.imul(a ^ (a >>> 7), a | 61)), ((a ^ (a >>> 14)) >>> 0) / 4294967296);
const cvs = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h });
const noSh = (o) => ((o.castShadow = o.receiveShadow = false), o);
const css = (c) => '#' + c.getHexString(THREE.SRGBColorSpace);

function add(p, geo, mat, x = 0, y = 0, z = 0) {
  const o = new Mesh(geo, mat);
  o.position.set(x, y, z);
  o.castShadow = o.receiveShadow = true;
  p.add(o);
  return o;
}
const box = (p, m, w, h, d, x = 0, y = 0, z = 0) => add(p, new Box(w, h, d), m, x, y + h / 2, z);
const rx = (g) => g.rotateX(PI / 2);
const rz = (g) => g.rotateZ(PI / 2);
function grp(p, x = 0, y = 0, z = 0) {
  const g = new Group();
  g.position.set(x, y, z);
  p.add(g);
  return g;
}

function gear(n, r, t = 0.09) {
  const s = new THREE.Shape(), a = (2 * PI) / n, ri = r - 0.09;
  for (let i = 0; i < n; i++)
    for (const [k, q] of [[ri, 0], [r, 0.2], [r, 0.5], [ri, 0.7]]) {
      const x = cos((i + q) * a) * k, y = sin((i + q) * a) * k;
      i || q ? s.lineTo(x, y) : s.moveTo(x, y);
    }
  s.holes.push(new THREE.Path().absarc(0, 0, r * 0.25, 0, 2 * PI, true));
  return new THREE.ExtrudeGeometry(s, { depth: t, bevelEnabled: false, curveSegments: 6 }).translate(0, 0, -t / 2);
}

function bake(g) {
  const by = new Map();
  for (const o of [...g.children]) {
    if (!o.isMesh || o.isInstancedMesh || o.children.length || o.userData.keep) continue;
    o.updateMatrix();
    const q = (o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone()).applyMatrix4(o.matrix);
    o.geometry.dispose();
    g.remove(o);
    by.has(o.material) ? by.get(o.material).push(q) : by.set(o.material, [q]);
  }
  for (const [m, list] of by) {
    const n = list.reduce((a, q) => a + q.attributes.position.array.length, 0);
    const pos = new Float32Array(n), nor = new Float32Array(n);
    let i = 0;
    for (const q of list) {
      pos.set(q.attributes.position.array, i);
      nor.set(q.attributes.normal.array, i);
      i += q.attributes.position.array.length;
      q.dispose();
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)).setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    add(g, geo, m);
  }
}

export function start(root, data) {
  const stage = root.querySelector('.ws-stage'), html = document.documentElement, mq = (q) => matchMedia(q);
  const reduce = mq('(prefers-reduced-motion: reduce)').matches, coarse = mq('(pointer: coarse)').matches;
  const wideQ = mq('(min-width: 900px)'), darkQ = mq('(prefers-color-scheme: dark)'), ac = new AbortController();
  const on = (t, type, fn) => t.addEventListener(type, fn, { signal: ac.signal });
  const el = (tag, cls, parent, text, at = {}) => {
    const e = document.createElement(tag);
    e.className = cls;
    if (text != null) e.textContent = text;
    for (const k in at) e.setAttribute(k, at[k]);
    parent.append(e);
    return e;
  };

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setClearColor(0, 0);
  renderer.shadowMap.enabled = true;

  const view = el('div', 'ws-view', stage), canvas = renderer.domElement, hintText = coarse ? data.ui.hintTouch : data.ui.hint;
  canvas.className = 'ws-canvas';
  canvas.tabIndex = 0;
  canvas.setAttribute('role', 'application');
  canvas.setAttribute('aria-label', hintText);
  view.append(canvas);
  const labelBox = el('div', 'ws-labels', view, null, { role: 'group', 'aria-label': data.ui.stationsLabel });
  const panel = el('div', 'ws-panel', view, null, { 'aria-live': 'polite' });
  const hint = el('p', 'ws-hint', view, hintText);
  const loading = el('p', 'ws-loading', view, data.ui.loading, { role: 'status' });
  const hud = el('div', 'ws-hud', view), tourP = el('p', 'ws-tour', hud, null, { 'aria-live': 'polite' });
  const dotsEl = el('span', 'ws-dots', tourP, null, { 'aria-hidden': 'true' }), tourT = el('span', '', tourP);
  const sndB = el('button', 'ws-snd', hud, null, { type: 'button' });
  const cdEl = el('div', 'ws-count', view, null, { 'aria-hidden': 'true' });

  const scene = new THREE.Scene(), fade = { transparent: true, depthWrite: false };
  const lam = (o) => new THREE.MeshLambertMaterial({ flatShading: true, ...o });
  const basic = (o) => new THREE.MeshBasicMaterial(o);
  const M = {
    floor: lam({ flatShading: false }), side: lam(), m1: lam(), m2: lam(), m3: lam(), tire: lam(), acc: lam(), denim: lam({ color: DENIM }),
    dust: lam({ flatShading: false, opacity: 0.8, ...fade }),
    screen: basic(), eye: basic(), tip: basic(), led: basic(), lamp: basic(), desk: basic(), ok: basic({ color: OK }),
    glass: basic({ opacity: 0.14, ...fade }), mark: basic(fade), halo: basic(fade),
    grid: new THREE.LineBasicMaterial({ transparent: true, opacity: 0.9 }), grid2: new THREE.LineBasicMaterial(),
  };
  const nums = [];

  const hemi = new THREE.HemisphereLight(), sun = new THREE.DirectionalLight();
  sun.position.set(-6, 15, 8);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow, { bias: -0.0004, normalBias: 0.03, radius: 3 });
  Object.assign(sun.shadow.camera, { left: -13, right: 13, top: 12, bottom: -12, near: 2, far: 40 });
  scene.add(hemi, sun, sun.target);

  const floorM = add(scene, new Box(PW, 0.5, PD), [M.side, M.side, M.floor, M.side, M.side, M.side], 0, -0.25, 0);
  floorM.castShadow = false;
  const hc = cvs(64, 64), hx = hc.getContext('2d'), hg = hx.createRadialGradient(32, 32, 8, 32, 32, 32);
  hg.addColorStop(0, '#fff');
  hg.addColorStop(1, 'rgba(255,255,255,0)');
  hx.fillStyle = hg;
  hx.fillRect(0, 0, 64, 64);
  M.halo.map = new THREE.CanvasTexture(hc);
  const haloM = noSh(add(scene, new THREE.PlaneGeometry(PW + 6, PD + 6).rotateX(-PI / 2), M.halo, 0.6, -0.55, 0.8));

  const lines = (step, inset) => {
    const a = [], y = 0.004;
    for (let x = -PW / 2 + inset; x <= PW / 2 - inset + 1e-3; x += step) a.push(x, y, -PD / 2 + inset, x, y, PD / 2 - inset);
    for (let z = -PD / 2 + inset; z <= PD / 2 - inset + 1e-3; z += step) a.push(-PW / 2 + inset, y, z, PW / 2 - inset, y, z);
    return new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(a, 3));
  };
  const gridA = new THREE.LineSegments(lines(1, 1), M.grid), gridB = new THREE.LineSegments(lines(PW - 0.8, 0.4), M.grid2);
  scene.add(gridA, gridB);

  const S = [];
  const local = (s, x, z) => {
    const dx = x - s.x, dz = z - s.z;
    return [dx * s.cos - dz * s.sin, dx * s.sin + dz * s.cos];
  };
  const toWorld = (s, lx, y, lz) => new V3(s.x + lx * s.cos + lz * s.sin, y, s.z - lx * s.sin + lz * s.cos);
  const rectDist = (s, x, z) => {
    const [lx, lz] = local(s, x, z), [x0, z0, x1, z1] = s.b;
    return hypot(max(x0 - lx, 0, lx - x1), max(z0 - lz, 0, lz - z1));
  };
  function collide(s, o, rad) {
    const [lx, lz] = local(s, o.x, o.z), [x0, z0, x1, z1] = s.b;
    let nx = lx - clamp(lx, x0, x1), nz = lz - clamp(lz, z0, z1), d = hypot(nx, nz);
    if (d >= rad) return null;
    if (d < 1e-6) {
      const m = [lx - x0, x1 - lx, lz - z0, z1 - lz], k = m.indexOf(min(...m));
      nx = [-1, 1, 0, 0][k];
      nz = [0, 0, -1, 1][k];
      d = -m[k];
    } else (nx /= d), (nz /= d);
    const ux = lx + nx * (rad - d), uz = lz + nz * (rad - d);
    o.x = s.x + ux * s.cos + uz * s.sin;
    o.z = s.z - ux * s.sin + uz * s.cos;
    return [nx * s.cos + nz * s.sin, -nx * s.sin + nz * s.cos];
  }

  const segHit = (s, ax, az, bx, bz, pad) => {
    const [x0, z0] = local(s, ax, az), [x1, z1] = local(s, bx, bz), b = s.b;
    let t0 = 0, t1 = 1;
    for (const [p, d, lo, hi] of [[x0, x1 - x0, b[0] - pad, b[2] + pad], [z0, z1 - z0, b[1] - pad, b[3] + pad]]) {
      if (abs(d) < 1e-9) {
        if (p < lo || p > hi) return false;
        continue;
      }
      const a = (lo - p) / d, c = (hi - p) / d;
      t0 = max(t0, min(a, c));
      t1 = min(t1, max(a, c));
      if (t0 > t1) return false;
    }
    return true;
  };
  const via = (gx, gz) => {
    for (const s of S) {
      if (!segHit(s, bot.x, bot.z, gx, gz, RR - 0.05)) continue;
      const e = RR + 0.45, b = s.b;
      let best = null, bd = 1e9;
      for (const [lx, lz] of [[b[0] - e, b[1] - e], [b[2] + e, b[1] - e], [b[0] - e, b[3] + e], [b[2] + e, b[3] + e]]) {
        const c = toWorld(s, lx, 0, lz);
        const r = hypot(c.x - bot.x, c.z - bot.z), d = r + hypot(gx - c.x, gz - c.z);
        if (r < 0.5 || abs(c.x) > PW / 2 - RR || abs(c.z) > PD / 2 - RR || segHit(s, bot.x, bot.z, c.x, c.z, RR - 0.1)) continue;
        if (d < bd) (bd = d), (best = c);
      }
      if (best) return best;
    }
    return null;
  };

  const build = {
    bench(g, s, G, st) {
      box(s, M.m2, 2.3, 0.1, 1, -0.95, 0.82, 0);
      for (const [x, z] of [[-2, -0.42], [0.1, -0.42], [-2, 0.42], [0.1, 0.42]]) box(s, M.m1, 0.09, 0.82, 0.09, x, 0, z);
      box(s, M.m1, 2.1, 0.05, 0.86, -0.95, 0.26, 0);
      box(s, M.m3, 0.55, 0.3, 0.4, -1.55, 0.31, 0.04);
      box(s, M.m1, 2.3, 1.35, 0.08, -0.95, 0.92, -0.52);
      box(s, M.m3, 0.32, 0.18, 0.2, -0.75, 0.92, 0.2);
      const g1 = add(g, gear(11, 0.46), M.m3, -1.55, 1.68, -0.43), g2 = add(g, gear(7, 0.31), M.m2, -0.87, 1.44, -0.43);
      const g3 = add(g, gear(6, 0.22), M.m3, -0.3, 1.86, -0.43);
      const arm = grp(g, -0.3, 0.92, 0.12);
      arm.scale.setScalar(1.35);
      add(arm, new Cyl(0.15, 0.19, 0.1, 12), M.m1, 0, 0.05, 0);
      const yaw = grp(arm, 0, 0.1, 0);
      add(yaw, new Cyl(0.08, 0.08, 0.14, 10), M.m2, 0, 0.07, 0);
      const sh = grp(yaw, 0, 0.16, 0);
      add(sh, new Box(0.09, 0.5, 0.09), M.m3, 0, 0.25, 0);
      const elb = grp(sh, 0, 0.5, 0);
      add(elb, rz(new Cyl(0.065, 0.065, 0.13, 10)), M.m1);
      add(elb, new Box(0.075, 0.4, 0.075), M.m3, 0, 0.2, 0);
      add(elb, new Box(0.16, 0.05, 0.1), M.m1, 0, 0.42, 0);
      for (const x of [-0.06, 0.06]) add(elb, new Box(0.03, 0.1, 0.06), M.m1, x, 0.49, 0);
      box(s, M.m2, 1.45, 1.55, 1.3, 1.3, 0, -0.05);
      add(s, new THREE.TorusGeometry(0.44, 0.07, 8, 24), M.m3, 1.3, 0.76, 0.6);
      add(s, rx(new Cyl(0.4, 0.4, 0.02, 24)), M.tire, 1.3, 0.76, 0.56);
      add(s, rx(new Cyl(0.4, 0.4, 0.01, 24)), M.glass, 1.3, 0.76, 0.64);
      box(s, M.m1, 1.45, 0.2, 0.06, 1.3, 1.3, 0.6);
      add(s, rx(new Cyl(0.07, 0.07, 0.06, 10)), M.m3, 1.75, 1.4, 0.65);
      add(s, new Box(0.08, 0.05, 0.03), M.ok, 0.85, 1.4, 0.64);
      const drum = grp(g, 1.3, 0.76, 0.6);
      for (let i = 0; i < 3; i++) {
        const a = (i * 2 * PI) / 3, p = add(drum, new Box(0.07, 0.16, 0.05), M.m3, sin(a) * 0.3, cos(a) * 0.3, 0);
        p.rotation.z = -a;
        add(drum, new THREE.IcosahedronGeometry(0.11, 0), M.m2, sin(i * 2.1 + 1) * 0.15, cos(i * 2.1 + 1) * 0.15, -0.01);
      }
      for (const [z, y] of [[-0.13, 0.43], [0.13, 0.43], [0, 0.65]]) add(s, rz(new Cyl(0.12, 0.12, 0.86, 14)), M.denim, -0.55, y, z);
      for (const q of [drum, arm, yaw, sh, elb]) bake(q);
      const cols = [DENIM.clone(), DENIM.clone().lerp(RAW, 0.4)];
      const pile = Array.from({ length: 7 }, (_, k) => {
        const m = add(g, new Box(0.44, 0.052, 0.32), lam(), -1.62, 0.946 + k * 0.054, 0.2);
        m.rotation.y = (rnd() - 0.5) * 0.3;
        return m;
      });
      const shown = () => pile.forEach((m, k) => ((m.visible = k < cols.length), k < cols.length && m.material.color.copy(cols[k])));
      shown();
      const pm = lam(), pair = grp(g);
      add(pair, new Box(0.34, 0.08, 0.05), pm);
      for (const x of [-0.09, 0.09]) add(pair, new Box(0.14, 0.46, 0.05), pm, x, -0.27, 0);
      pair.visible = false;
      const A = new V3(1.3, 0.8, 0.8), B = new V3(), door = new V3(1.3, 0.95, 0.8), gm = st.game, PF = 0.018;
      const water = noSh(add(g, rx(new Cyl(0.37, 0.37, 0.01, 24)), basic({ color: RAW.clone() }), 1.3, 0.76, 0.575));
      water.visible = false;
      let spin = 0, lvl = 0, hold = false, ft = 0, n = 0, tgt = 0.5, band = 0.11, speed = 0.4, wob = 0, res = [], perf = 0, fly = null, gt = 0, suds = 0, near = 1;
      const ORD = [[0.09, 0.34, 0], [0.05, 0.42, 0], [0.045, 0.34, 0.5], [0.04, 0.48, 0.5], [0.036, 0.54, 0.7]];
      const order = () => (([band, speed, wob] = ORD[n]), (tgt = 0.3 + gr() * 0.5), (lvl = 0));
      const adv = (to) => {
        const e = clamp((to - ft) / 1000, 0, 0.1), g0 = gt;
        ft = to;
        gt += e;
        lvl = min(1, lvl + speed * (e + (wob / 6.5) * (cos(6.5 * g0) - cos(6.5 * gt))));
      };
      const release = (torn) => {
        hold = false;
        water.visible = false;
        const d = abs(lvl - tgt), at = g.localToWorld(door.clone());
        let q = 0;
        if (torn) bad(G, at, gm.pop.torn);
        else if (d <= PF) (q = 1), perf++, good(G, 120, at, gm.pop.perfect, true);
        else if (d <= band) (q = 1 - (0.4 * (d - PF)) / (band - PF)), good(G, round(100 * q), at);
        else (q = max(0, 0.5 - d)), bad(G, at, gm.pop[lvl < tgt ? 'dark' : 'light']);
        if (!torn && d > PF) near = min(near, d - PF);
        res.push(q);
        fly = { t: 0, c: torn ? BAD.clone().lerp(RAW, 0.5) : RAW.clone().lerp(STONE, lvl), miss: q < 0.5 };
        pm.color.copy(fly.c);
        pair.visible = true;
        n++;
      };
      Object.assign(G, {
        hold: true,
        start: () => ((n = perf = gt = 0), (near = 1), (res = []), (hold = false), (pair.visible = false), order()),
        end: () => ((hold = false), (water.visible = false)),
        act(k, d, t = performance.now()) {
          if (!G.run || G.over || fly) return;
          if (d) return void ((hold = true), (water.visible = true), (ft = t));
          if (hold) adv(t), release(lvl >= 1);
        },
        stats: () => [min(n + 1, 5)],
        meter: () => [lvl, tgt - band, tgt + band, tgt - PF, tgt + PF],
        score: () => ({
          ...rate(G.pts, [400, 650, 900]),
          parts: [perf, round((100 * res.reduce((a, b) => a + b, 0)) / max(res.length, 1))],
          note: near < 1 ? fmt(gm.near, [max(1, round(near * 100))]) : null,
        }),
      });
      return (t, dt) => {
        g1.rotation.z = t * 0.7;
        g2.rotation.z = -t * 0.7 * (11 / 7) + 0.2;
        g3.rotation.z = t * 0.7 * (11 / 6) + 0.3;
        const wash = game === G && G.run && hold && !fly;
        if (wash) {
          adv(performance.now());
          water.material.color.copy(RAW).lerp(STONE, min(lvl, 1));
          if ((suds -= dt) < 0) {
            suds = 0.1;
            const q = g.localToWorld(door.clone());
            burst(q.x, q.y, q.z, { n: 2, sp: 0.5, up: 1.6, life: 0.55, pal: [STONE, M.eye.color] });
          }
          if (lvl >= 1) (lvl = 1), release(true);
        }
        if (fly) {
          const q = min((fly.t += dt) / 0.75, 1);
          if (fly.miss) B.set(1.25, 0.04, 1.2);
          else B.set(-1.62, 0.95 + min(cols.length, 6) * 0.054, 0.2);
          pair.position.lerpVectors(A, B, q).y += sin(q * PI) * (fly.miss ? 0.5 : 1.1);
          pair.rotation.set((-PI / 2) * q, fly.miss ? 0 : q * PI * 2, fly.miss ? q * 2.2 : 0);
          if (q >= 1) {
            if (!fly.miss) {
              cols.push(fly.c);
              if (cols.length > 7) cols.shift();
              shown();
              pair.visible = false;
            }
            sfx(fly.miss ? 'thunk' : 'knock');
            fly = null;
            if (game === G && !G.over) n >= 5 ? (G.over = true) : order();
          }
        }
        drum.rotation.z = spin += dt * (wash ? 26 : 6 * sin(t * 0.5));
        yaw.rotation.y = sin(t * 0.6) * 0.9;
        sh.rotation.z = -0.35 + sin(t * 0.9) * 0.3;
        elb.rotation.z = 1.1 + sin(t * 1.1 + 1) * 0.35;
      };
    },
    qa(g, s, G, st) {
      const L = 4.4, T = 0.74, ax = -0.5, px = 1.0;
      box(s, M.m1, L, 0.14, 0.78, 0, T - 0.14, 0);
      box(s, M.tire, L - 0.06, 0.03, 0.62, 0, T - 0.01, 0);
      for (const x of [-L / 2 + 0.2, L / 2 - 0.2]) for (const z of [-0.3, 0.3]) box(s, M.m1, 0.08, T - 0.14, 0.08, x, 0, z);
      for (const x of [-L / 2, L / 2]) add(s, rx(new Cyl(0.09, 0.09, 0.76, 10)), M.m2, x, T - 0.06, 0);
      for (const z of [-0.5, 0.5]) box(s, M.m2, 0.12, 1.5, 0.12, ax, 0, z);
      box(s, M.m2, 0.32, 0.16, 1.16, ax, 1.5, 0);
      add(s, new Box(0.24, 0.05, 0.92), M.lamp, ax, 1.475, 0);
      add(s, new THREE.IcosahedronGeometry(0.08, 1), M.lamp, ax, 1.72, 0.45);
      box(s, M.m2, 0.36, 0.28, 0.3, px, T - 0.1, -0.62);
      box(s, M.m1, 0.9, 0.06, 0.62, px, 0, 1.02);
      box(s, M.m1, 0.9, 0.3, 0.05, px, 0, 1.31);
      box(s, M.m1, 0.9, 0.14, 0.05, px, 0, 0.73);
      for (const x of [px - 0.43, px + 0.43]) box(s, M.m1, 0.05, 0.3, 0.62, x, 0, 1.02);
      const rod = add(g, new Box(0.26, 0.16, 0.12), M.m3, px, T + 0.1, -0.44);
      const gm = st.game, X0 = -L / 2 + 0.1, X1 = L / 2 - 0.1, Y = T + 0.16, TT = 30, WN = 0.48;
      const bx = Array.from({ length: 6 }, (_, i) => ({ m: add(g, new Box(0.32, 0.28, 0.32), lam()), x: -2.1 - i * 1.15, st: 0, t: 0, kx: 0, kind: 'ok', chk: false, done: false, rr: false, ev: false }));
      const ring = noSh(add(g, new THREE.RingGeometry(0.3, 0.37, 28).rotateX(-PI / 2), basic({ ...fade, opacity: 0.95 }), px, T + 0.006, 0));
      ring.visible = false;
      let flash = 0;
      const lamp = (c) => ((flash = 0.5), M.lamp.color.copy(c));
      const at = (b) => g.localToWorld(new V3(b.x, Y + 0.45, 0));
      const target = () => bx.find((b) => b.st === 0 && b.chk && !b.done && abs(b.x - px) < WN);
      const kick = (b) => Object.assign(b, { st: 1, t: 0, kx: b.x, done: true });
      const kindOf = () => {
        if (G.n < 5) return G.n === 4 && (G.sf = 5), ['fail', 'ok', 'fail', 'ok', 'flaky'][G.n++];
        const q = 1 - max(G.t, 0) / TT, r = gr();
        return r < 0.25 + q * 0.07 ? 'fail' : r < 0.4 + q * 0.17 ? 'flaky' : 'ok';
      };
      Object.assign(G, {
        start() {
          Object.assign(G, { t: TT, lives: 3, cnt: [0, 0, 0], n: 0, sf: 0 });
          bx.forEach((b, i) => Object.assign(b, { st: 0, x: X0 - 0.3 - i * 1.15, chk: false, done: false, rr: false, ev: false, kind: 'ok' }));
        },
        end: () => (ring.visible = false),
        act(k, d) {
          if (!d || !G.run || G.over) return;
          const b = target();
          if (!b) return sfx('knock');
          const q = at(b);
          if (k === 'e') {
            kick(b);
            lamp(b.kind === 'fail' ? OK : BAD);
            if (b.kind === 'fail') return G.cnt[0]++, good(G, 100, q, gm.pop.caught);
            return bad(G, q, b.kind === 'flaky' ? gm.pop.flakyOut : gm.pop.wrong, false, b.kind === 'flaky' ? 50 : 100);
          }
          if (b.tw && b.kind === 'flaky') return (b.kind = 'fail'), (b.rr = true), lamp(BAD), pop(gm.pop.twice, q, BAD), sfx('knock');
          if (b.kind === 'flaky') return (b.kind = 'pass'), (b.done = true), G.cnt[1]++, lamp(OK), good(G, 100, q, gm.pop.flaky);
          if (b.kind === 'fail') return b.rr ? sfx('knock') : ((b.rr = true), lamp(BAD), pop(gm.pop.still, q, BAD), sfx('knock'));
          b.done = true;
          bad(G, q, gm.pop.already, false, 20);
        },
        stats: () => G.cnt,
        meter: () => [max(0, G.t) / TT],
        score: () => ({ ...rate(G.pts, [800, 2800, 4500]), parts: G.cnt }),
      });
      return (t, dt) => {
        let ext = 0;
        const play = game === G, live = play && G.run, v = live ? (0.9 + (1 - max(G.t, 0) / TT) * 1.25) * ((G.sf -= dt) > 0 ? 0.55 : 1) : play ? 0 : 0.75;
        if (live && !G.over && (G.t -= dt) <= 0) G.over = true;
        const minX = min(...bx.filter((b) => !b.st).map((b) => b.x), X0 + 1.2), tb = live && target();
        ring.visible = play;
        if (play) ring.material.color.copy(tb ? P.acc : M.m2.color), ring.scale.setScalar(tb ? 1 + 0.08 * sin(t * 12) : 1);
        for (const b of bx) {
          let y = Y, z = 0, sc = 1;
          if (b.st === 0) {
            b.x += dt * v;
            if (!b.chk && b.x > ax) {
              b.chk = true;
              b.kind = play ? kindOf() : rnd() < 0.28 ? 'fail' : 'ok';
              b.tw = b.kind === 'flaky' && G.t < TT * 0.6 && gr() < 0.45;
              lamp(b.kind === 'fail' ? BAD : b.kind === 'flaky' ? AMB : OK);
            }
            if (!play && b.kind === 'fail' && b.x >= px) Object.assign(b, { x: px, st: 1, t: 0, kx: px });
            if (live && !b.done && !b.ev && b.chk && b.x > px + WN) {
              b.ev = true;
              if (b.kind === 'fail') G.cnt[2]++, bad(G, at(b), gm.pop.missed, true);
              else if (b.kind === 'flaky') bad(G, at(b), gm.pop.unchecked, false, 25);
              else G.pts += 10;
            }
            sc = clamp((b.x - X0) / 0.25, 0, 1) * clamp((X1 - b.x) / 0.25, 0, 1);
            if (b.x >= X1) b.st = 3;
          } else if (b.st === 1) {
            const q = min((b.t += dt) / 0.45, 1), far = abs(b.kx - px);
            if (far < 0.5) ext = max(ext, sin(q * PI));
            b.x = b.kx + (px - b.kx) * q;
            z = q * 1.02;
            y = Y - (Y - 0.2) * q * q + sin(q * PI) * (0.12 + far * 0.25);
            if (q >= 1) (b.st = 2), (b.t = 0);
          } else if (b.st === 2) {
            z = 1.02;
            y = 0.2;
            sc = clamp((1.9 - (b.t += dt)) / 0.3, 0, 1);
            if (b.t > 1.9) b.st = 3;
          }
          if (b.st === 3) {
            Object.assign(b, { st: 0, x: min(X0 - 0.3, minX - (play ? 0.95 + rnd() * 0.55 : 1.15)), chk: false, done: false, rr: false, ev: false, kind: 'ok' });
            sc = 0;
          }
          b.m.position.set(b.x, y, z);
          b.m.scale.setScalar(max(sc, 1e-3));
          b.m.rotation.y = b.st === 2 ? 0.3 : 0;
          const c = b.m.material.color.copy(M.m3.color);
          if (play && b.chk && b.st !== 2) {
            if (b.kind === 'fail') c.lerp(BAD, 0.8);
            else if (b.kind === 'flaky') c.lerp(sin(t * 15) > 0 ? BAD : OK, 0.75);
            else if (b.kind === 'pass') c.lerp(OK, 0.6);
          }
        }
        rod.position.z = -0.44 + ext * 0.3;
        if (flash > 0 && (flash -= dt) <= 0) M.lamp.color.copy(M.m2.color);
      };
    },
    backend(g, s) {
      const led = [];
      for (const x of [-1.05, 0, 1.05]) {
        box(s, M.m1, 0.94, 2.15, 0.82, x, 0, 0);
        for (let j = 0; j < 7; j++) {
          box(s, M.m2, 0.74, 0.15, 0.03, x - 0.02, 0.28 + j * 0.25, 0.41);
          led.push([x + 0.24, 0.355 + j * 0.25], [x + 0.32, 0.355 + j * 0.25]);
        }
      }
      const im = new THREE.InstancedMesh(new Box(0.05, 0.04, 0.03), M.led, led.length);
      const d = new THREE.Object3D(), dim = new THREE.Color(), white = new THREE.Color();
      led.forEach(([x, y], i) => {
        d.position.set(x, y, 0.44);
        d.updateMatrix();
        im.setMatrixAt(i, d.matrix);
        im.setColorAt(i, OK);
      });
      g.add(im);
      let acc = 0;
      return (t, dt) => {
        if ((acc += dt) < 0.09) return;
        acc = 0;
        dim.copy(M.m2.color);
        white.copy(M.eye.color);
        for (let k = 0; k < 6; k++) {
          const r = rnd();
          im.setColorAt((rnd() * led.length) | 0, r < 0.5 ? OK : r < 0.8 ? dim : white);
        }
        im.instanceColor.needsUpdate = true;
      };
    },
    agent(g, s, G, st) {
      box(s, M.m2, 2.3, 0.08, 0.95, 0, 0.76, 0);
      for (const x of [-1.07, 1.07]) for (const z of [-0.38, 0.38]) box(s, M.m1, 0.08, 0.76, 0.08, x, 0, z);
      box(s, M.m1, 2.1, 0.42, 0.04, 0, 0.3, -0.38);
      box(s, M.m1, 0.34, 0.03, 0.24, 0, 0.84, -0.22);
      box(s, M.m1, 0.07, 0.34, 0.07, 0, 0.84, -0.26);
      box(s, M.m1, 0.92, 0.035, 0.3, -0.05, 0.84, 0.2);
      box(s, M.m3, 0.36, 0.24, 0.28, 0.82, 0.84, 0.02);
      add(s, new Box(0.06, 0.05, 0.02), M.desk, 0.92, 1.0, 0.165);
      add(s, new Box(0.18, 0.03, 0.02), M.m1, 0.76, 1.0, 0.165);
      const mon = grp(g, 0, 1.56, -0.24), sc = cvs(256, 160), cx = sc.getContext('2d'), tex = new THREE.CanvasTexture(sc);
      mon.rotation.set(-0.12, 0.5, 0, 'YXZ');
      add(s, new Box(1.42, 0.88, 0.07), M.m1, 0, 1.56, -0.24).rotation.copy(mon.rotation);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = 4;
      noSh(add(mon, new THREE.PlaneGeometry(1.3, 0.78), basic({ map: tex }), 0, 0, 0.037));
      add(s, new Cyl(0.055, 0.05, 0.12, 12), M.m3, -0.84, 0.9, 0.26);
      add(s, new THREE.TorusGeometry(0.035, 0.012, 6, 12), M.m3, -0.785, 0.9, 0.26);
      const rows = Array.from({ length: 23 }, () => [(rnd() * 3) | 0, 36 + rnd() * 120, rnd() < 0.2]);
      const hex = (c) => '#' + c.getHexString(), hexS = (c) => '#' + c.getHexString(THREE.SRGBColorSpace);
      const fill = (c, x, y, w, h) => ((cx.fillStyle = c), cx.fillRect(x, y, w, h));
      const badge = (ok) => {
        fill('rgba(0,0,0,.55)', 0, 0, 256, 160);
        Object.assign(cx, { strokeStyle: hexS(ok ? OK : BAD), lineWidth: 7, lineCap: 'round', lineJoin: 'round' });
        cx.beginPath();
        cx.arc(128, 80, 38, 0, 2 * PI);
        if (ok) cx.moveTo(110, 81), cx.lineTo(123, 94), cx.lineTo(148, 67);
        else cx.moveTo(115, 67), cx.lineTo(141, 93), cx.moveTo(141, 67), cx.lineTo(115, 93);
        cx.stroke();
      };
      const gm = st.game, yes = gm.act[0][0], df = new Intl.DateTimeFormat(data.lang, { day: 'numeric', month: 'short' });
      const now = Date.now(), day = (n) => df.format(new Date(now + n * 864e5));
      let run = 0, done = reduce ? 1 : 0, roll = 0, acc = 1, tab = [], says = 0, truth = 0, k = 0, tl = 0, T0 = 12, verdict = 0, last = false, rv = 0, seenV = -1;
      const deal = () => {
        const names = shuffle(gm.names, gr);
        tab = Array.from({ length: 5 + (k >> 1) }, (_, i) => {
          const on = gr() < 0.74, r = gr(), end = r < 0.36 ? null : r < 0.68 && k ? (k > 1 ? -1 : -8) - floor(gr() * 18) : 1 + floor(gr() * 30);
          return { name: names[i], on, end, run: on && (end === null || end > 0) };
        });
        truth = tab.filter((r) => r.run).length;
        const en = tab.filter((r) => r.on).length;
        says = gr() < 0.5 ? truth : en !== truth && gr() < 0.75 ? en : truth + (truth > 0 && gr() < 0.5 ? -1 : 1);
        T0 = tl = max(5, 10 - k);
        verdict = 0;
        rv++;
        screenDirty = true;
      };
      const judge = (said) => {
        const at = mon.localToWorld(new V3(0, 0.75, 0.2));
        last = said === (says === truth);
        if (said == null) bad(G, at, gm.pop.time);
        else if (last) good(G, 100 + round(max(0, tl) * 10), at, gm.pop.right);
        else bad(G, at, fmt(gm.pop.wrongN, [truth]), false, 100);
        verdict = 1.6;
        rv++;
        screenDirty = true;
      };
      Object.assign(G, {
        start: () => ((k = 0), deal()),
        end: () => (screenDirty = true),
        act: (key, d) => d && G.run && !G.over && verdict <= 0 && judge(key === yes),
        stats: () => [min(k + 1, 6)],
        meter: () => [verdict > 0 ? 0 : max(0, tl) / T0],
        score: () => ({ ...rate(G.pts, [400, 1000, 1550]), parts: [G.right, 6] }),
        ui(card) {
          const w = el('div', 'ws-gt', card);
          G.capEl = el('p', 'ws-gt-cap', w);
          const hd = el('div', 'ws-gt-head', w);
          G.saysEl = el('p', 'ws-gt-says', hd);
          G.mineEl = el('p', 'ws-gt-mine', hd);
          const tb = el('table', 'ws-tab', w), hr = el('tr', '', el('thead', '', tb));
          for (const c of gm.cols) el('th', '', hr, c);
          G.tbEl = el('tbody', '', tb);
          seenV = -1;
        },
        uiStep() {
          if (seenV === rv || !G.tbEl) return;
          seenV = rv;
          G.capEl.textContent = fmt(gm.today, [day(0)]);
          G.saysEl.textContent = fmt(gm.says, [says]);
          G.mineEl.textContent = fmt(gm.mine, [tab.filter((r) => !r.x).length]);
          G.tbEl.parentNode.className = 'ws-tab' + (verdict > 0 ? (last ? ' ws-ok' : ' ws-no') : '');
          const fi = [...G.tbEl.querySelectorAll('button')].indexOf(document.activeElement);
          G.tbEl.replaceChildren();
          for (const r of tab) {
            const tr = el('tr', (verdict > 0 && r.run ? 'run' : '') + (r.x ? ' x' : ''), G.tbEl);
            on(tr, 'click', () => verdict <= 0 && G.run && !G.over && ((r.x = !r.x), rv++, (screenDirty = true), sfx('knock')));
            el('button', '', el('td', '', tr), r.name, { type: 'button', 'aria-pressed': !!r.x });
            el('td', r.on ? 'on' : 'off', tr, r.on ? gm.on : gm.off);
            el('td', r.end !== null && r.end < 0 ? 'past' : '', tr, r.end === null ? '—' : day(r.end));
          }
          G.tbEl.querySelectorAll('button')[fi]?.focus({ preventScroll: true });
        },
      });
      return (t, dt) => {
        if (game === G) {
          if (G.run && !G.over) {
            if (verdict > 0) {
              if ((verdict -= dt) <= 0) ++k >= 6 ? (G.over = true) : deal();
            } else if ((tl -= dt) <= 0) judge(null);
          }
          if (!screenDirty) return;
          screenDirty = false;
          fill(hex(M.screen.color), 0, 0, 256, 160);
          Object.assign(cx, { textBaseline: 'middle', textAlign: 'left', font: `600 15px ${mono}`, fillStyle: hexS(P.acc) });
          cx.fillText(fmt(gm.says, [says]), 14, 19);
          fill(hex(M.m2.color), 14, 32, 228, 2);
          tab.forEach((r, i) => {
            const y = 46 + i * 16;
            cx.fillStyle = hexS(r.on ? OK : M.m2.color);
            cx.beginPath();
            cx.arc(20, y, 4, 0, 2 * PI);
            cx.fill();
            Object.assign(cx, { font: `500 11px ${mono}`, textAlign: 'left', fillStyle: hexS(verdict > 0 && r.run ? OK : M.eye.color) });
            cx.fillText(r.name, 32, y);
            Object.assign(cx, { textAlign: 'right', fillStyle: hexS(r.end !== null && r.end < 0 ? BAD : M.m2.color) });
            cx.fillText(r.end === null ? '—' : day(r.end), 242, y);
            if (r.x) fill(hex(M.m2.color), 12, y, 232, 1.5);
          });
          if (verdict > 0) {
            Object.assign(cx, { strokeStyle: hexS(last ? OK : BAD), lineWidth: 4, lineCap: 'round' });
            cx.beginPath();
            if (last) cx.moveTo(214, 19), cx.lineTo(222, 27), cx.lineTo(238, 11);
            else cx.moveTo(216, 11), cx.lineTo(234, 27), cx.moveTo(234, 11), cx.lineTo(216, 27);
            cx.stroke();
          }
          M.desk.color.copy(verdict > 0 ? (last ? OK : BAD) : M.m2.color);
          tex.needsUpdate = true;
          return;
        }
        run += dt;
        acc += dt;
        if (done > 0 && !reduce && (done -= dt) <= 0) run = 0;
        else if (done <= 0 && run > 4.4) done = 1.8;
        if (done <= 0) roll += dt * 34;
        if (acc < 1 / 12 && !screenDirty) return;
        acc = 0;
        screenDirty = false;
        fill(hex(M.screen.color), 0, 0, 256, 160);
        fill(hex(M.m2.color), 14, 14, 228, 2);
        const o = roll % 15, top = floor(roll / 15);
        cx.save();
        cx.beginPath();
        cx.rect(0, 22, 256, 126);
        cx.clip();
        for (let i = 0; i < 10; i++) {
          const [ind, w, hot] = rows[(top + i) % rows.length];
          fill(hex(hot ? P.acc : M.m2.color), 16 + ind * 14, 28 + i * 15 - o, w, 6);
        }
        cx.restore();
        if (done > 0) badge(true);
        M.desk.color.copy(done > 0 ? OK : M.m2.color);
        tex.needsUpdate = true;
      };
    },
  };

  data.stations.forEach((st, i) => {
    const [x, z, r] = SPOT[st.id];
    const G = { i }, g = grp(scene), sg = grp(g), tick = build[st.id](g, sg, G, st);
    bake(sg);
    const bb = new THREE.Box3().setFromObject(g), { min: b0, max: b1 } = bb;
    g.position.set(x, 0, z);
    g.rotation.y = r;
    g.traverse((o) => (o.userData.si = i));
    const s = { i, id: st.id, g, G, x, z, cos: cos(r), sin: sin(r), b: [b0.x, b0.z, b1.x, b1.z], tick, pts: [], glowA: 0 };
    s.glowM = basic({ map: M.halo.map, ...fade, opacity: 0 });
    s.glow = noSh(add(scene, new THREE.PlaneGeometry(b1.x - b0.x + 1.8, b1.z - b0.z + 1.8).rotateX(-PI / 2), s.glowM));
    s.glow.position.copy(toWorld(s, (b0.x + b1.x) / 2, 0.008, (b0.z + b1.z) / 2));
    s.glow.rotation.y = r;
    s.pad = toWorld(s, 0, 0, b1.z + 1.05);
    s.face = atan2(x - s.pad.x, z - s.pad.z);
    s.top = toWorld(s, (b0.x + b1.x) / 2, b1.y + 0.45, (b0.z + b1.z) / 2);
    s.c = toWorld(s, (b0.x + b1.x) / 2, 0.7, b1.z * 0.5);
    for (const px of [b0.x, b1.x]) for (const pz of [b0.z, b1.z + 1.6]) for (const py of [0, b1.y]) s.pts.push(toWorld(s, px, py, pz));
    s.lab = el('button', 'ws-label', labelBox, null, { type: 'button' });
    el('span', 'ws-label-i', s.lab, st.index);
    el('span', 'ws-label-t', s.lab, st.title);
    on(s.lab, 'click', () => go(i));
    s.numC = cvs(128, 64);
    const nm = basic({ map: new THREE.CanvasTexture(s.numC), ...fade });
    nm.map.anisotropy = 8;
    nums.push(nm);
    s.num = noSh(add(scene, new THREE.PlaneGeometry(1, 0.5), nm));
    s.num.rotation.set(-PI / 2, 0, AZ);
    S.push(s);
  });
  const mono = getComputedStyle(html).getPropertyValue('--mono').trim() || 'monospace';
  let hudR = null;
  const dots = S.map(() => el('i', '', dotsEl));
  const measure = () => {
    S.forEach((s) => ((s.hw = s.lab.offsetWidth / 2), (s.hh = s.lab.offsetHeight)));
    const a = hud.getBoundingClientRect(), v = view.getBoundingClientRect();
    hudR = a.width ? [a.left - v.left, a.bottom - v.top] : null;
  };
  const seen = new Set();
  try {
    for (const id of JSON.parse(sessionStorage.getItem('ws-tour') || '[]')) seen.add(id);
  } catch {}
  const tourUI = () => {
    const n = S.filter((s) => seen.has(s.id)).length;
    S.forEach((s, i) => (dots[i].classList.toggle('on', seen.has(s.id)), s.lab.classList.toggle('ws-done', seen.has(s.id))));
    tourT.textContent = n === S.length ? data.ui.tourDone : fmt(data.ui.tour, [n]);
    tourP.classList.toggle('ws-all', n === S.length);
  };
  const drawNums = () => {
    if (dead) return;
    S.forEach((s, i) => {
      const c = s.numC.getContext('2d');
      c.clearRect(0, 0, 128, 64);
      Object.assign(c, { font: `500 50px ${mono}`, fillStyle: '#fff', textAlign: 'center', textBaseline: 'middle' });
      c.fillText(data.stations[i].index, 64, 34);
      nums[i].map.needsUpdate = true;
    });
    measure();
  };

  const path = new THREE.CatmullRomCurve3(S.map((s) => new V3(s.pad.x, 0.012, s.pad.z)), false, 'centripetal');
  const rings = grp(scene);
  S.forEach((s, i) => {
    add(rings, new THREE.RingGeometry(0.34, 0.45, 28).rotateX(-PI / 2), (s.ringM = lam()), s.pad.x, 0.012, s.pad.z);
    const t = path.getTangentAt(i / (S.length - 1)), n = new V3(t.z, 0, -t.x);
    if (n.dot(new V3(s.x - s.pad.x, 0, s.z - s.pad.z)) < 0) n.negate();
    s.num.position.copy(s.pad).addScaledVector(n, 0.95).setY(0.012);
  });
  bake(rings);
  for (const o of rings.children) o.castShadow = false;
  const ND = floor(path.getLength() / 0.5);
  const dashes = new THREE.InstancedMesh(new Box(0.1, 0.02, 0.28), M.acc, ND);
  dashes.receiveShadow = true;
  dashes.frustumCulled = false;
  scene.add(dashes);
  const dmy = new THREE.Object3D(), tv = new V3();
  let pathR = 1;
  const layDashes = (off) => {
    for (let i = 0; i < ND; i++) {
      const u = ((i + off) % ND) / ND;
      path.getPointAt(u, dmy.position);
      path.getTangentAt(u, tv);
      dmy.rotation.y = atan2(tv.x, tv.z);
      dmy.scale.setScalar(u <= pathR ? clamp(min(u, 1 - u) * ND, 0.001, 1) : 0.001);
      dmy.updateMatrix();
      dashes.setMatrixAt(i, dmy.matrix);
    }
    dashes.instanceMatrix.needsUpdate = true;
  };
  layDashes(0);

  const sA = S[data.stations.findIndex((d) => d.id === 'backend')], sB = S[data.stations.findIndex((d) => d.id === 'agent')];
  const c0 = toWorld(sA, sA.b[2] + 0.05, 0.05, -0.1), c3 = toWorld(sB, sB.b[0] + 0.25, 0.05, sB.b[1] + 0.2);
  const cable = new THREE.CatmullRomCurve3([c0, c0.clone().add(new V3(0.9, 0, 0.5)), c3.clone().add(new V3(-0.4, 0, -1.4)), c3]);
  const cableM = add(scene, new THREE.TubeGeometry(cable, 48, 0.05, 6), M.tire);
  cableM.castShadow = false;
  const clen = cable.getLength();
  const NG = sA.G, gm3 = data.stations[sA.i].game, NT = 30, GU = 0.5, QS = 0.075, CODE = { 500: BAD, 429: AMB, 401: VIO }, OPEN = [500, 429, 401];
  const gp = cable.getPointAt(GU), gtan = cable.getTangentAt(GU), gate = grp(scene, gp.x, 0, gp.z), gateM = basic();
  gate.rotation.y = atan2(gtan.x, gtan.z);
  for (const x of [-0.27, 0.27]) box(gate, M.m2, 0.06, 0.6, 0.06, x, 0, 0);
  box(gate, M.m2, 0.62, 0.06, 0.08, 0, 0.6, 0);
  add(gate, new Box(0.16, 0.05, 0.1), gateM, 0, 0.69, 0);
  const gc = cvs(256, 192), gx = gc.getContext('2d');
  const gsM = new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(gc), transparent: true, depthTest: false, depthWrite: false }), gs = new THREE.Sprite(gsM);
  gsM.map.colorSpace = THREE.SRGBColorSpace;
  gs.position.copy(gp).setY(2.25);
  gs.renderOrder = 15;
  gs.visible = false;
  scene.add(gs);
  const packets = Array.from({ length: 6 }, (_, i) => ({ m: add(scene, new Box(0.17, 0.17, 0.17), basic()), u: i / 6, dir: 1, wait: 0, back: 0, tried: false, st: 'move', code: 0, tt: 0, t0: 1, fill: 0, b: 1, w: 1, win: 0, y: 0, vy: 0 }));
  const paint = (p) => p.m.material.color.copy(CODE[p.code] || (p.dir < 0 || p.wait > 0 ? BAD : M.eye.color));
  let cur = null;
  const pat = () => cur.m.position.clone().setY(0.85);
  const leave = (p, ok) => {
    if (ok) Object.assign(p, { st: 'go', code: 0 }), paint(p);
    else Object.assign(p, { st: 'drop', y: p.m.position.y, vy: 1.4 });
    cur = null;
  };
  const respawn = (p) => {
    const lo = min(0, ...packets.filter((q) => q !== p && q.st === 'move').map((q) => q.u));
    Object.assign(p, { st: 'move', u: lo - QS * (1 + rnd() * 2.5), code: 0, dir: 1, wait: 0, tried: false });
    p.m.rotation.set(0, 0, 0);
    paint(p);
  };
  const toGate = (p) => {
    const pr = 1 - max(NG.t, 0) / NT, r = gr(), a = 0.4 - pr * 0.12;
    p.code = OPEN[NG.n++] ?? (r < a ? 200 : r < a + 0.25 ? 500 : r < a + 0.47 + pr * 0.06 ? 429 : 401);
    Object.assign(p, { st: 'gate', fill: 0, win: 0, early: 0, bo: false, x2: p.code === 500 && NG.n > 5 && gr() < 0.4, b: 0.9 + gr() * 0.6, w: 1.0 - pr * 0.4 });
    p.tt = p.t0 = p.code === 200 ? 0.35 : p.code === 500 ? 1.6 - pr * 0.45 : 1.4;
    cur = p;
    paint(p);
  };
  const retry = () => {
    const p = cur;
    if (!p || p.code === 200) return sfx('knock');
    const at = pat();
    if (p.code === 500 && p.x2 && !p.bo) return Object.assign(p, { bo: true, fill: 0, b: 1.2 }), pop(gm3.pop.again, at, BAD), sfx('knock');
    if (p.code === 500 && !p.bo) return NG.cnt[0]++, good(NG, 100, at, gm3.pop.retried), leave(p, true);
    if (p.code === 401) return bad(NG, at, gm3.pop.storm, false, 50), leave(p, false);
    const pf = p.w - p.win < 0.1;
    if (p.win > 0) return NG.cnt[0]++, good(NG, pf ? 200 : round(150 - (50 * (p.w - p.win)) / p.w), at, pf ? gm3.pop.perfect : gm3.pop.backoff, pf), leave(p, true);
    if (++p.early > 1) return bad(NG, at, gm3.pop.limited, true), leave(p, false);
    bad(NG, at, gm3.pop.early, false, 20);
    Object.assign(p, { b: min(p.b * 1.7, 3.2), fill: 0 });
  };
  const drawGate = (p) => {
    const w4 = p.code === 429 || p.bo, col = p.win > 0 ? OK : CODE[p.code] || OK;
    const f = w4 ? (p.win > 0 ? p.win / p.w : p.fill) : p.code === 200 ? 1 : max(0, p.tt) / p.t0;
    gx.clearRect(0, 0, 256, 192);
    gx.fillStyle = css(P.bg);
    gx.beginPath();
    gx.arc(128, 96, 84, 0, 2 * PI);
    gx.fill();
    Object.assign(gx, { lineWidth: 12, lineCap: 'round', strokeStyle: css(M.m2.color) });
    gx.beginPath();
    gx.arc(128, 96, 68, 0, 2 * PI);
    gx.stroke();
    gx.strokeStyle = css(col);
    gx.beginPath();
    gx.arc(128, 96, 68, -PI / 2, -PI / 2 + 2 * PI * clamp(f, 0.001, 1));
    gx.stroke();
    Object.assign(gx, { font: `700 46px ${mono}`, textAlign: 'center', textBaseline: 'middle', fillStyle: css(col) });
    gx.fillText(p.code, 128, 99);
    gsM.map.needsUpdate = true;
  };
  Object.assign(NG, {
    start() {
      Object.assign(NG, { t: NT, lives: 3, cnt: [0, 0, 0], n: 0 });
      cur = null;
      packets.forEach((p, i) => (Object.assign(p, { st: 'move', u: GU - 0.12 - i * 0.13, code: 0, dir: 1, wait: 0 }), p.m.rotation.set(0, 0, 0), paint(p)));
    },
    end() {
      cur = null;
      gs.visible = false;
      packets.forEach((p, i) => (Object.assign(p, { st: 'move', u: i / 6, code: 0, dir: 1, wait: 0, tried: false }), p.m.rotation.set(0, 0, 0), paint(p)));
    },
    act: (k, d) => d && NG.run && !NG.over && retry(),
    targets: () => (cur && NG.run ? [cur.m] : []),
    pick: () => NG.run && !NG.over && retry(),
    frame: [0.3, 0.5, 0.7].map((u) => cable.getPointAt(u)).concat(gp.clone().setY(2.9)),
    stats: () => NG.cnt,
    meter: () => [max(0, NG.t) / NT],
    score: () => ({ ...rate(NG.pts, [2000, 3500, 6500]), parts: NG.cnt }),
  });
  const net = (dt) => {
    const play = game === NG, live = play && NG.run, du = (dt * (live ? 1.15 + (1 - max(NG.t, 0) / NT) * 0.8 : 1.2)) / clen;
    if (live && !NG.over && (NG.t -= dt) <= 0) NG.over = true;
    if (play) {
      if (live && cur && !NG.over) {
        const p = cur;
        if (p.code === 429 || p.bo) {
          if (p.win > 0) (p.win -= dt) <= 0 && (NG.cnt[2]++, bad(NG, pat(), gm3.pop.timeout, true), leave(p, false));
          else if ((p.fill += dt / p.b) >= 1) (p.fill = 1), (p.win = p.w), sfx('tick');
        } else if ((p.tt -= dt) <= 0) {
          if (p.code === 200) (NG.pts += 10), leave(p, true);
          else if (p.code === 500) NG.cnt[2]++, bad(NG, pat(), gm3.pop.timeout, true), leave(p, false);
          else NG.cnt[1]++, good(NG, 60, pat(), gm3.pop.skip), leave(p, false);
        }
      }
      let lim = cur ? GU - QS : GU;
      for (const p of packets.filter((q) => q.st === 'move').sort((a, b) => b.u - a.u)) {
        if (live) p.u = min(p.u + du, lim);
        lim = min(p.u, lim) - QS;
        if (live && !cur && !NG.over && p.u >= GU - 1e-4) toGate(p);
      }
      for (const p of packets) {
        if (p.st === 'go' && (p.u += du * 1.5) >= 1) respawn(p);
        if (p.st === 'drop' && ((p.vy -= 11 * dt), (p.y += p.vy * dt)) < -0.4) respawn(p);
      }
    } else
      for (const p of packets) {
        if (p.wait > 0) {
          if ((p.wait -= dt) <= 0) (p.dir = 1), paint(p);
          continue;
        }
        p.u += (p.dir * dt * (p.dir < 0 ? 1.6 : 1.2)) / clen;
        if (p.dir > 0 && !p.tried && p.u > 0.5) (p.tried = true), rnd() < 0.3 && ((p.dir = -1), (p.back = p.u - 0.12), paint(p));
        if (p.dir < 0 && p.u <= p.back) (p.dir = 0), (p.wait = 0.9);
        if (p.u >= 1) (p.u -= 1), (p.tried = false);
      }
    for (const p of packets) {
      p.m.visible = cableM.visible && p.u >= 0;
      if (p.st === 'drop') {
        p.m.position.y = p.y;
        p.m.rotation.x += dt * 9;
      } else {
        cable.getPointAt(clamp(p.u, 0, 1), p.m.position);
        p.m.position.y = 0.16 + (p.dir < 0 ? sin(((p.u - p.back) / 0.12) * PI) * 0.18 : p.st === 'gate' && p.code !== 200 ? abs(sin(clock * 9)) * 0.1 : 0);
        p.m.rotation.y = p.u * 12;
      }
      p.m.scale.setScalar(play ? 1.6 : 1);
    }
    gs.visible = !!(live && cur);
    if (gs.visible) gs.scale.set((1.6 * cs.d) / 26, (1.2 * cs.d) / 26, 1), drawGate(cur);
    gateM.color.copy(live && cur ? (cur.win > 0 ? OK : CODE[cur.code] || OK) : M.m2.color);
  };

  const bot = { x: 0.2, z: 1.2, h: AZ, v: 0, y: 0, vy: 0, sq: 0, sqv: 0, roll: 0, pitch: 0, blink: 2, bt: 0, wl: 0, wr: 0, on: false, drop: false, hit: 0, steer: 0, turbo: false, trail: 0 };
  let expr = '', exprT = 0, look = 0, faceKey = '';
  const R = grp(scene);
  R.visible = false;
  const lean = grp(R, 0, 0.19, 0), sq = grp(lean, 0, -0.19, 0);
  box(sq, M.tire, 0.72, 0.2, 0.9, 0, 0.2, 0);
  add(sq, rx(new THREE.CapsuleGeometry(0.32, 0.34, 4, 12)).scale(1.12, 0.78, 1), M.acc, 0, 0.64, 0);
  add(sq, new Cyl(0.07, 0.09, 0.18, 8), M.tire, 0, 0.94, -0.02);
  const head = grp(sq, 0, 1.19, -0.02);
  add(head, rz(new THREE.CapsuleGeometry(0.22, 0.3, 4, 12)), M.acc);
  add(head, new Box(0.5, 0.27, 0.06), M.screen, 0, 0, 0.2);
  const fcv = cvs(128, 64), fx = fcv.getContext('2d');
  const face = noSh(add(head, new THREE.PlaneGeometry(0.46, 0.23), basic({ map: new THREE.CanvasTexture(fcv), ...fade }), 0, 0, 0.236));
  face.material.map.colorSpace = THREE.SRGBColorSpace;
  face.userData.keep = true;
  for (const x of [-0.4, 0.4]) add(head, rz(new Cyl(0.08, 0.08, 0.07, 10)), M.tire, x, 0, 0);
  add(head, new Cyl(0.014, 0.014, 0.3, 5), M.tire, 0.14, 0.33, -0.04);
  add(head, new THREE.IcosahedronGeometry(0.055, 1), M.tip, 0.14, 0.5, -0.04);
  bake(head);
  bake(sq);
  const wheelG = rz(new Cyl(0.19, 0.19, 0.15, 10)), spokeG = new Box(0.16, 0.05, 0.3);
  const wheels = [[-0.42, 0.3], [0.42, 0.3], [-0.42, -0.3], [0.42, -0.3]].map(([x, z]) => {
    const w = add(R, wheelG, M.tire, x, 0.19, z);
    add(w, spokeG, M.m3).castShadow = false;
    return w;
  });

  const crates = [[-1.6, 3.4, 0], [-0.9, 4.2, 0], [1.9, 3.7, 0], [2.6, 4.7, 1], [-3.4, 4.6, 1], [0.7, 4.7, 0]].map(([x, z, cone]) => {
    const o = grp(scene, x, 0, z), h = cone ? 0.62 : 0.56, p = grp(o, 0, h / 2, 0), m = grp(p, 0, -h / 2, 0);
    if (cone) {
      box(m, M.m1, 0.5, 0.06, 0.5);
      add(m, new Cyl(0.05, 0.22, 0.56, 10), M.m1, 0, 0.34, 0);
      add(m, new Cyl(0.125, 0.165, 0.12, 10), M.m3, 0, 0.32, 0);
    } else {
      box(m, M.m3, 0.56, 0.56, 0.56);
      box(m, M.m2, 0.58, 0.1, 0.58, 0, 0.23, 0);
    }
    bake(m);
    o.rotation.y = rnd() * PI;
    return { o, p, x, z, h, ph: h / 2, y: 0, vy: 0, tx: 0, tz: 0, wx: 0, wz: 0, air: false, vx: 0, vz: 0, r: cone ? 0.27 : 0.36, spin: 0, cone };
  });

  const DN = 40, dust = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.15, 0), M.dust, DN);
  dust.frustumCulled = false;
  scene.add(dust);
  const puffs = Array.from({ length: DN }, () => ({ life: 0, max: 1, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, s: 1 }));
  let pi = 0, live = 1;
  const puff = (x, z, n, sp) => {
    if (reduce) return;
    for (let k = 0; k < n; k++) {
      const p = puffs[pi++ % DN], a = rnd() * 2 * PI, life = 0.5 + rnd() * 0.4;
      Object.assign(p, { life, max: life, x, y: 0.12, z, vx: cos(a) * sp, vz: sin(a) * sp, vy: 0.5 + rnd() * 0.6, s: 0.6 + rnd() * 0.6 });
    }
    live = 1;
  };
  const dustStep = (dt) => {
    if (!live) return;
    live = 0;
    puffs.forEach((p, i) => {
      if (p.life > 0) (p.life -= dt), (p.x += p.vx * dt), (p.y += p.vy * dt), (p.z += p.vz * dt), (live = 1);
      dmy.position.set(p.x, p.y, p.z);
      dmy.rotation.set(0, 0, 0);
      dmy.scale.setScalar(p.life > 0 ? sin((1 - p.life / p.max) * PI) * p.s + 1e-3 : 1e-3);
      dmy.updateMatrix();
      dust.setMatrixAt(i, dmy.matrix);
    });
    dust.instanceMatrix.needsUpdate = true;
  };

  const mark = noSh(add(scene, new THREE.RingGeometry(0.22, 0.32, 28).rotateX(-PI / 2), M.mark, 0, 0.02, 0));
  mark.visible = false;
  let markT = 0;

  const CN = 64, conf = new THREE.InstancedMesh(new Box(0.07, 0.016, 0.11), lam({ color: 0xffffff }), CN), bits = Array.from({ length: CN }, () => ({ life: 0 }));
  conf.frustumCulled = false;
  for (let i = 0; i < CN; i++) conf.setColorAt(i, OK);
  scene.add(conf);
  let confLive = 1, cb = 0;
  const burst = (x, y, z, o = {}) => {
    if (reduce) return;
    const { n = CN, sp = 2.6, up = 6, life = 2.4, pal = [P.acc, OK, DENIM, M.eye.color] } = o;
    for (let k = 0; k < n; k++) {
      const i = cb++ % CN, b = bits[i], a = rnd() * 2 * PI, v = (0.4 + rnd()) * sp;
      Object.assign(b, { life: life * (0.7 + rnd() * 0.5), x, y, z, vx: cos(a) * v, vz: sin(a) * v, vy: up * (0.6 + rnd() * 0.8), rx: rnd() * 6, ry: rnd() * 6, wx: (rnd() - 0.5) * 16, wy: (rnd() - 0.5) * 16 });
      conf.setColorAt(i, pal[k % pal.length]);
    }
    conf.instanceColor.needsUpdate = true;
    confLive = 1;
  };
  const confStep = (dt) => {
    if (!confLive) return false;
    confLive = 0;
    const fr = exp(-1.6 * dt);
    bits.forEach((b, i) => {
      if (b.life > 0) {
        b.life -= dt;
        b.vy -= 9.8 * dt;
        b.vx *= fr;
        b.vz *= fr;
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        b.z += b.vz * dt;
        if (b.y < 0.012) Object.assign(b, { y: 0.012, vy: 0, vx: b.vx * 0.6, vz: b.vz * 0.6, wx: 0, wy: 0, rx: 0 });
        b.rx += b.wx * dt;
        b.ry += b.wy * dt;
        confLive = 1;
      }
      dmy.position.set(b.x || 0, b.y || 0, b.z || 0);
      dmy.rotation.set(b.rx || 0, b.ry || 0, 0);
      dmy.scale.setScalar(b.life > 0 ? min(1, b.life / 0.5) : 1e-3);
      dmy.updateMatrix();
      conf.setMatrixAt(i, dmy.matrix);
    });
    conf.instanceMatrix.needsUpdate = true;
    return true;
  };
  const FT = Array.from({ length: 10 }, () => {
    const c = cvs(512, 96), m = new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthTest: false, depthWrite: false }), sp = new THREE.Sprite(m);
    m.map.colorSpace = THREE.SRGBColorSpace;
    sp.visible = false;
    sp.renderOrder = 20;
    scene.add(sp);
    return { c, m, sp, life: 0, k: 1, y0: 0 };
  });
  let fti = 0;
  const pop = (text, at, col, k = 1) => {
    const f = FT[fti++ % FT.length], x = f.c.getContext('2d');
    x.setTransform(1, 0, 0, 1, 0, 0);
    x.clearRect(0, 0, 512, 96);
    x.font = `700 44px ${mono}`;
    const z = min(1, 490 / x.measureText(text).width);
    x.setTransform(z, 0, 0, z, 256 * (1 - z), 48 * (1 - z));
    Object.assign(x, { textAlign: 'center', textBaseline: 'middle', lineJoin: 'round', lineWidth: 12, strokeStyle: css(P.bg), fillStyle: css(col) });
    x.strokeText(text, 256, 50);
    x.fillText(text, 256, 50);
    f.m.map.needsUpdate = true;
    Object.assign(f, { life: 1, k, y0: at.y });
    f.sp.position.copy(at);
    f.sp.visible = true;
  };
  const popStep = (dt) => {
    let any = false;
    for (const f of FT) {
      if (f.life <= 0) continue;
      any = true;
      f.life -= dt * 0.9;
      const a = 1 - f.life, z = ((f.k * cs.d) / 30) * (1 + 0.3 * max(0, 1 - a * 7));
      f.sp.position.y = f.y0 + (reduce ? 0 : a * 0.8);
      f.m.opacity = clamp(f.life * 3, 0, 1);
      f.sp.scale.set(2.5 * z, 0.47 * z, 1);
      if (f.life <= 0) f.sp.visible = false;
    }
    return any;
  };
  const good = (G, base, at, label, big) => {
    G.streak++;
    G.right++;
    const m = min(4, 1 + floor(G.streak / 3)), pts = base * m, med = big || m > G.mult;
    G.pts += pts;
    if (m > G.mult) pop(fmt(data.ui.combo, [m]), at.clone().setY(at.y + 0.6), P.acc, 0.85), sfx('combo'), m === 4 && (hs = max(hs, 0.08));
    if (big) hs = max(hs, 0.06);
    G.mult = m;
    pop((label ? label + '  ' : '') + '+' + pts, at, OK);
    burst(at.x, at.y, at.z, { n: med ? 10 : 3, sp: 1.1, up: 2.6, life: 0.8, pal: [OK, P.acc, M.eye.color] });
    sfx('good');
  };
  const bad = (G, at, label, life, pen = 0) => {
    G.streak = 0;
    G.mult = 1;
    G.wrong++;
    G.pts = max(0, G.pts - pen);
    const c = life ? 3 : pen ? 2 : 1;
    if (c >= (G.why?.c || 0)) G.why = { c, label, s: ceil(G.et) };
    pop(label + (pen ? '  −' + pen : ''), at, BAD);
    if (life || pen) shake = max(shake, life ? 0.35 : 0.2);
    if (life) hs = max(hs, 0.1);
    sfx('bad');
    if (life && G.lives != null && --G.lives <= 0) G.over = true;
  };

  let ax = null, out = null, nbuf = null, sound = false;
  try {
    sound = localStorage.getItem('ws-sound') === '1';
  } catch {}
  const audio = () => {
    if (!sound) return;
    if (ax) return ax.state === 'suspended' && vis && ax.resume();
    try {
      ax = new AudioContext();
    } catch {
      return;
    }
    out = ax.createGain();
    out.gain.value = 0.55;
    out.connect(ax.destination);
    nbuf = ax.createBuffer(1, ax.sampleRate * 0.4, ax.sampleRate);
    const d = nbuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = rnd() * 2 - 1;
  };
  const tone = (f0, f1, d, type = 'sine', v = 0.12, at = 0) => {
    const t = ax.currentTime + at, o = ax.createOscillator(), gn = ax.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f0, t);
    o.frequency.exponentialRampToValueAtTime(f1, t + d);
    gn.gain.setValueAtTime(0.0001, t);
    gn.gain.exponentialRampToValueAtTime(v, t + 0.012);
    gn.gain.exponentialRampToValueAtTime(0.0001, t + d);
    o.connect(gn).connect(out);
    o.start(t);
    o.stop(t + d + 0.03);
  };
  const thud = (d, v, cut) => {
    const t = ax.currentTime, src = ax.createBufferSource(), lp = ax.createBiquadFilter(), gn = ax.createGain();
    src.buffer = nbuf;
    lp.type = 'lowpass';
    lp.frequency.value = cut;
    gn.gain.setValueAtTime(v, t);
    gn.gain.exponentialRampToValueAtTime(0.0001, t + d);
    src.connect(lp).connect(gn).connect(out);
    src.start(t);
    src.stop(t + d);
  };
  const SFX = {
    jump: () => tone(250, 700, 0.2),
    land: (k = 1) => (thud(0.16, 0.3 * k, 420), tone(120, 55, 0.14, 'sine', 0.16 * k)),
    bump: () => (thud(0.12, 0.3, 900), tone(150, 70, 0.12, 'triangle', 0.1)),
    knock: () => tone(340, 250, 0.06, 'square', 0.04),
    chime: () => (tone(660, 660, 0.16, 'sine', 0.1), tone(990, 990, 0.26, 'sine', 0.09, 0.11)),
    good: () => tone(880, 1320, 0.11, 'sine', 0.1),
    bad: () => tone(210, 140, 0.2, 'square', 0.045),
    win: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, f, 0.24, 'triangle', 0.09, i * 0.1)),
    tick: () => tone(1046, 1046, 0.07, 'sine', 0.07),
    go: () => (tone(784, 784, 0.1, 'triangle', 0.08), tone(1568, 1568, 0.24, 'triangle', 0.08, 0.08)),
    thunk: () => (thud(0.22, 0.4, 260), tone(95, 48, 0.2, 'sine', 0.16)),
    combo: () => [880, 1175, 1480].forEach((f, i) => tone(f, f, 0.09, 'triangle', 0.06, i * 0.05)),
  };
  function sfx(k, a) {
    if (sound && ax?.state === 'running') SFX[k](a);
  }
  const sndUI = () => ((sndB.textContent = sound ? data.ui.soundOn : data.ui.soundOff), sndB.classList.toggle('on', sound));
  on(sndB, 'click', () => {
    sound = !sound;
    try {
      localStorage.setItem('ws-sound', sound ? '1' : '0');
    } catch {}
    if (sound) audio(), sfx('chime');
    sndUI();
  });

  const cam = new THREE.PerspectiveCamera(30, 1, 0.5, 200), DIR = new V3(), tdir = new V3(), C0 = new V3(0, 0.3, 0), pv = new V3(), corners = [];
  for (const x of [-PW / 2, PW / 2]) for (const z of [-PD / 2, PD / 2]) for (const y of [-0.5, 2.3]) corners.push(new V3(x, y, z));
  const cs = { t: C0.clone(), d: 40, ox: 0, oy: 0 }, goalCam = { t: new V3(), d: 40, ox: 0, oy: 0 };
  let W = 1, H = 1, wide = true, base = { d: 40, ox: 0, oy: 0 }, focus = null, cardR = null;
  const place = (t, d, ox, oy, dir = DIR) => {
    cam.position.copy(dir).multiplyScalar(d).add(t);
    cam.lookAt(t);
    cam.setViewOffset(W, H, ox, oy, W, H);
    cam.updateMatrixWorld();
  };
  const proj = (p) => (pv.copy(p).project(cam), [((pv.x + 1) / 2) * W, ((1 - pv.y) / 2) * H]);
  const rect = (withCard) => {
    const m = round(min(W, H) * (wide ? 0.06 : 0.04));
    let r = [wide ? W * 0.4 : 0, 0, W, H];
    if (withCard && cardR) {
      const above = [r[0], 0, r[2], cardR[1]], left = [r[0], 0, min(r[2], cardR[0]), H];
      const area = (q) => max(0, q[2] - q[0]) * max(0, q[3] - q[1]);
      r = area(above) >= area(left) ? above : left;
    }
    return [r[0] + m, r[1] + m, r[2] - m, r[3] - m];
  };
  const fit = (pts, t, r) => {
    const cx = (r[0] + r[2]) / 2, cy = (r[1] + r[3]) / 2, hx = (r[2] - r[0]) / 2, hy = (r[3] - r[1]) / 2;
    const f = { t, d: 40, ox: W / 2 - cx, oy: H / 2 - cy };
    for (let k = 0; k < 8; k++) {
      place(t, f.d, f.ox, f.oy);
      const q = pts.map(proj), xs = q.map((p) => p[0]), ys = q.map((p) => p[1]);
      const x0 = min(...xs), x1 = max(...xs), y0 = min(...ys), y1 = max(...ys);
      f.ox += (x0 + x1) / 2 - cx;
      f.oy += (y0 + y1) / 2 - cy;
      f.d *= max((x1 - x0) / hx, (y1 - y0) / hy) / 2;
    }
    return f;
  };
  const frameOpen = () => {
    const pl = game === S[open].G;
    focus = fit([...S[open].pts, new V3(bot.x, 1.4, bot.z), ...((pl && game.frame) || [])], S[open].c, rect(true));
    focus.d = clamp(focus.d * (pl ? 1.12 : 1.3), base.d * (wide ? 0.62 : 0.48) * (pl ? 0.82 : 1), base.d * 0.9);
  };
  const measureCard = () => {
    const c = panel.querySelector('.ws-card:not(.ws-bye)');
    if (!c) return (cardR = null);
    const a = c.getBoundingClientRect(), v = view.getBoundingClientRect();
    cardR = [a.left - v.left, a.top - v.top, a.right - v.left, a.bottom - v.top];
  };

  let dead = false, ready = false, raf = 0, last = 0, vis = false, clock = 0, dirty = true, screenDirty = true, P = {};
  let open = -1, dismissed = -1, arrive = -1, goal = null, hinted = false, down = null, drag = null, hover = null;
  let game = null, gr = rnd, hs = 0, win = -1, engaged = false, inView = false, shake = 0, stick = null, intro = -1;
  try {
    if (!reduce && !sessionStorage.getItem('ws-intro')) intro = 0;
  } catch {}
  const keys = new Set();

  const cc = cvs(1, 1).getContext('2d', { willReadFrequently: true });
  const isDark = () => (html.dataset.theme ? html.dataset.theme === 'dark' : darkQ.matches);
  const tok = (name, dark) => {
    let v = getComputedStyle(html).getPropertyValue(name).trim();
    if (v.startsWith('light-dark(')) {
      let n = 0, i = 11;
      for (; i < v.length - 1 && (v[i] !== ',' || n); i++) n += v[i] === '(' ? 1 : v[i] === ')' ? -1 : 0;
      v = (dark ? v.slice(i + 1, -1) : v.slice(11, i)).trim();
    }
    cc.clearRect(0, 0, 1, 1);
    cc.fillStyle = '#888';
    cc.fillStyle = v;
    cc.fillRect(0, 0, 1, 1);
    const d = cc.getImageData(0, 0, 1, 1).data;
    return new THREE.Color().setRGB(d[0] / 255, d[1] / 255, d[2] / 255, THREE.SRGBColorSpace);
  };
  const theme = () => {
    if (dead) return;
    const dark = isDark(), c = (n) => tok(n, dark), mix = (a, b, t) => a.clone().lerp(b, t), dk = (a, b) => (dark ? a : b);
    const bg = c('--bg'), ink = c('--ink'), raised = c('--raised'), line = c('--line'), acc = c('--accent'), muted = c('--muted');
    const col = {
      floor: raised, side: mix(raised, ink, dk(0.08, 0.16)), m1: mix(bg, ink, dk(0.2, 0.82)), m2: mix(bg, ink, dk(0.36, 0.5)),
      m3: mix(bg, ink, dk(0.5, 0.14)), tire: mix(bg, ink, dk(0.06, 0.9)), acc, mark: acc, dust: mix(raised, ink, dk(0.25, 0.1)),
      screen: mix(bg, ink, dk(0.02, 0.94)), eye: dk(ink, bg), grid: line, grid2: mix(line, ink, 0.2), halo: dk(new THREE.Color(0), ink),
    };
    col.lamp = col.desk = col.m2;
    for (const k in col) M[k].color.copy(col[k]);
    for (const m of nums) m.color.copy(muted);
    for (const p of packets) paint(p);
    for (const s of S) for (const m of [s.ringM, s.glowM]) m.color.copy(seen.has(s.id) ? OK : acc);
    faceKey = '';
    P = { dark, acc, bg };
    M.halo.opacity = dk(0.5, 0.1);
    hemi.groundColor.copy(mix(raised, ink, 0.3));
    hemi.intensity = dk(2.2, 1.95);
    sun.intensity = dk(2.1, 1.6);
    sun.shadow.intensity = dk(0.8, 0.7);
    screenDirty = dirty = true;
  };

  const hintOff = () => hinted || ((hinted = true), hint.classList.add('ws-gone'));
  const go = (i) => {
    const s = S[i];
    hintOff();
    engaged = true;
    if (open >= 0 && open !== i) closePanel();
    dismissed = -1;
    keys.clear();
    goal = { x: s.pad.x, z: s.pad.z, face: s.face, si: i, stall: 0 };
  };
  const visit = (i) => {
    const s = S[i];
    if (seen.has(s.id)) return;
    seen.add(s.id);
    try {
      sessionStorage.setItem('ws-tour', JSON.stringify([...seen]));
    } catch {}
    s.ringM.color.copy(OK);
    s.glowM.color.copy(OK);
    tourUI();
    setFace('happy', 1.5);
    if (seen.size < S.length) return sfx('chime');
    win = i;
    sfx('win');
    burst(bot.x, 1.3, bot.z);
  };
  const curCard = () => panel.querySelector('.ws-card:not(.ws-bye)');
  const refit = () => (measureCard(), frameOpen());
  const bindAct = (b, k, G) => {
    if (!G.hold) return on(b, 'click', () => (audio(), G.act(k, true)));
    on(b, 'pointerdown', (e) => (audio(), b.setPointerCapture(e.pointerId), G.act(k, true, e.timeStamp)));
    for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) on(b, t, (e) => G.act(k, false, e.timeStamp));
    on(b, 'keydown', (e) => (e.code === 'Space' || e.code === 'Enter') && (e.preventDefault(), e.repeat || G.act(k, true, e.timeStamp)));
    on(b, 'keyup', (e) => (e.code === 'Space' || e.code === 'Enter') && G.act(k, false, e.timeStamp));
  };
  const nf = new Intl.NumberFormat(data.lang);
  const bestOf = (id) => {
    try {
      return +localStorage.getItem('ws-best-' + id) || 0;
    } catch {
      return 0;
    }
  };
  const count = (t) => {
    cdEl.textContent = t;
    cdEl.classList.toggle('go', typeof t === 'string');
    cdEl.classList.remove('on');
    void cdEl.offsetWidth;
    cdEl.classList.add('on');
  };
  const fillCard = (card, i) => {
    const st = data.stations[i], gm = st.game, G = S[i].G, live = game === G, ui = data.ui;
    card.replaceChildren();
    if (win === i && !live) {
      const w = el('div', 'ws-win', card);
      el('p', 'ws-win-t', w, ui.winTitle);
      el('p', 'ws-win-x', w, ui.winText);
      if (!st.links.some((l) => l.href === ui.winLink.href)) el('a', 'ws-link', w, ui.winLink.label, { href: ui.winLink.href });
    }
    const meta = el('p', 'ws-meta', card);
    el('span', 'ws-idx', meta, st.index);
    el('span', 'ws-years', meta, live ? st.title : st.years);
    el('h2', 'ws-title', card, live ? gm.title : st.title);
    const tx = el('p', 'ws-text', card, live ? null : st.text);
    if (live) gm.how.split(new RegExp(`\\b([${gm.act.map(([k]) => k.toUpperCase()).join('')}])\\b`)).forEach((p, j) => (j % 2 ? el('kbd', '', tx, p) : tx.append(p)));
    if (live) {
      if (gm.legend) {
        const ul = el('ul', 'ws-legend', card);
        for (const [k, t] of gm.legend) el('li', '', ul, t).prepend(el('i', 'k-' + k, card));
      }
      G.ui?.(card);
      if (G.meter) {
        const m = el('div', 'ws-meter' + (G.hold ? ' ws-wash' : ''), card, null, { 'aria-hidden': 'true' });
        G.band = el('span', 'ws-band', m);
        G.perf = el('em', 'ws-perf', m);
        G.fill = el('i', '', m);
      }
      const gh = el('div', 'ws-gh', card), pp = el('p', 'ws-gp', gh);
      G.ptsEl = el('b', '', pp, '0');
      pp.append(' ' + ui.pts);
      G.multEl = el('p', 'ws-gm', gh, '×1');
      G.livesEl = G.lives != null ? el('p', 'ws-gl', gh, null, { 'aria-label': ui.lives }) : null;
      G.statEl = el('p', 'ws-stat', gh, null, { 'aria-live': 'polite' });
      G.shown = { p: 0 };
      const acts = el('div', 'ws-acts', card);
      for (const [k, label] of gm.act) {
        const [t, key] = label.split(' · '), b = el('button', 'ws-act', acts, t, { type: 'button' });
        if (key) el('kbd', '', b, key);
        bindAct(b, k, G);
      }
    } else {
      const L = G.last, b = bestOf(st.id);
      if (L) {
        const r = el('div', 'ws-result', card), sr = el('p', 'ws-stars', r, null, { role: 'img', 'aria-label': fmt(ui.stars, [L.stars]) });
        for (let k = 0; k < 3; k++) el('i', k < L.stars ? 'on' : '', sr, null, { style: '--k:' + k });
        const pl = el('p', 'ws-pts', r);
        el('b', '', pl, nf.format(L.pts));
        pl.append(' ' + ui.pts);
        el('span', L.isNew ? 'ws-new' : 'ws-best', pl, L.isNew ? ui.newBest : fmt(ui.best, [nf.format(b)]));
        el('p', 'ws-stat ws-res', r, fmt(gm.result, L.parts));
        if (L.next) el('p', 'ws-stat ws-next', r, fmt(ui.nextStar, [nf.format(L.next)]));
        if (L.why) el('p', 'ws-stat ws-next', r, fmt(ui.why, [L.why.label, L.why.s]));
        if (L.note) el('p', 'ws-stat ws-next', r, L.note);
      } else if (b) el('p', 'ws-stat ws-best', card, fmt(ui.best, [nf.format(b)]));
      const ul = el('ul', 'ws-links', card);
      if (gm) {
        const b = el('button', 'ws-play', el('li', '', ul), L ? ui.again : ui.play, { type: 'button' });
        el('kbd', '', b, 'Enter');
        on(b, 'click', () => startGame(i));
      }
      for (const l of st.links) el('a', 'ws-link', el('li', '', ul), l.label, { href: l.href });
    }
    on(el('button', 'ws-x', card, null, { type: 'button', 'aria-label': ui.close, title: ui.close }), 'click', () => dismiss(true));
  };
  const startGame = (i) => {
    const G = S[i].G;
    audio();
    game = G;
    Object.assign(G, { over: false, run: false, cd: 3, pts: 0, mult: 1, streak: 0, right: 0, wrong: 0, lives: null, et: 0, why: null });
    gr = seeded(G.i * 3 + 1);
    hs = 0;
    G.start();
    win = -1;
    fillCard(curCard(), i);
    curCard().querySelector('.ws-act')?.focus({ preventScroll: true });
    view.classList.add('ws-playing');
    curCard().scrollIntoView({ block: 'nearest', behavior: reduce ? 'auto' : 'smooth' });
    refit();
    const r = rect(true), x = round((r[0] + r[2]) / 2), y = round((r[1] + r[3]) / 2);
    Object.assign(cdEl.style, { left: x + 'px', top: y + 'px' });
    view.style.setProperty('--fx', x + 'px');
    view.style.setProperty('--fy', y + 'px');
    count(3);
    sfx('tick');
  };
  const stopGame = (done) => {
    const G = game;
    game = null;
    G.run = false;
    G.end?.();
    cdEl.classList.remove('on');
    view.classList.remove('ws-playing');
    if (done) {
      const id = data.stations[G.i].id, r = G.score(), isNew = r.pts > bestOf(id);
      G.last = { ...r, isNew, why: G.why };
      if (isNew)
        try {
          localStorage.setItem('ws-best-' + id, r.pts);
        } catch {}
      sfx(r.stars >= 2 ? 'win' : 'chime');
      if (isNew || r.stars === 3) burst(bot.x, 1.4, bot.z);
    }
    screenDirty = true;
    if (open !== G.i) return;
    const c = curCard();
    fillCard(c, G.i);
    c.querySelector('.ws-play')?.focus({ preventScroll: true });
    refit();
  };
  const refreshGame = (dt) => {
    const G = game, gm = data.stations[G.i].game, sh = G.shown || {};
    if (G.cd > 0) {
      const a = ceil(G.cd);
      if ((G.cd -= dt) <= 0) (G.run = true), count(data.ui.go), sfx('go');
      else if (ceil(G.cd) !== a) count(ceil(G.cd)), sfx('tick');
    }
    if (G.statEl) {
      const t = fmt(gm.line, G.stats());
      if (t !== sh.t) G.statEl.textContent = sh.t = t;
      if (G.pts !== sh.p) G.ptsEl.textContent = nf.format(round((sh.p = abs(G.pts - sh.p) < 1 ? G.pts : sh.p + (G.pts - sh.p) * min(1, dt * 10))));
      if (G.mult !== sh.m) {
        G.multEl.textContent = '×' + (sh.m = G.mult);
        G.multEl.classList.remove('hot');
        void G.multEl.offsetWidth;
        G.multEl.classList.toggle('hot', G.mult > 1);
      }
      if (G.livesEl && G.lives !== sh.l) {
        G.livesEl.textContent = '●'.repeat(max(0, (sh.l = G.lives))) + '○'.repeat(max(0, 3 - G.lives));
        G.livesEl.classList.toggle('low', G.lives === 1);
      }
    }
    if (G.meter && G.fill) {
      const [v, lo, hi, plo, phi] = G.meter(), pc = (x) => (clamp(x, 0, 1) * 100).toFixed(1) + '%';
      G.fill.style.width = pc(v);
      if (lo != null) G.band.style.cssText = `left:${pc(lo)};width:${((min(hi, 1) - max(lo, 0)) * 100).toFixed(1)}%`;
      if (plo != null) G.perf.style.cssText = `left:${pc(plo)};width:${((phi - plo) * 100).toFixed(1)}%`;
    }
    G.uiStep?.();
    if (G.run && !G.over) G.et += dt;
    if (G.over) stopGame(true);
  };
  const openPanel = (i) => {
    closePanel();
    open = i;
    visit(i);
    fillCard(el('article', 'ws-card', panel), i);
    S[i].lab.classList.add('ws-cur');
    view.classList.add('ws-carded');
    refit();
  };
  const closePanel = () => {
    if (open < 0) return;
    S[open].lab.classList.remove('ws-cur');
    open = -1;
    win = -1;
    focus = cardR = null;
    view.classList.remove('ws-carded');
    if (game) stopGame(false);
    for (const c of panel.querySelectorAll('.ws-card:not(.ws-bye)'))
      if (reduce) c.remove();
      else (c.inert = true), c.classList.add('ws-bye'), setTimeout(() => c.remove(), 240);
  };
  const dismiss = (refocus) => {
    const i = open, inside = panel.contains(document.activeElement);
    dismissed = i;
    closePanel();
    if (refocus || inside) (S[i].hid ? canvas : S[i].lab).focus({ preventScroll: true });
  };

  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), ground = new THREE.Plane(new V3(0, 1, 0), 0), hit = new V3();
  const aim = (px, py) => ray.setFromCamera(ndc.set((px / W) * 2 - 1, 1 - (py / H) * 2), cam);
  const pickStation = () => ray.intersectObjects(S.map((s) => s.g), true)[0]?.object.userData.si ?? -1;
  const pickFloor = () => {
    if (!ray.ray.intersectPlane(ground, hit) || abs(hit.x) >= PW / 2 || abs(hit.z) >= PD / 2) return null;
    return { x: clamp(hit.x, -PW / 2 + RR, PW / 2 - RR), z: clamp(hit.z, -PD / 2 + RR, PD / 2 - RR) };
  };
  const xy = (e) => {
    const r = canvas.getBoundingClientRect();
    return [e.clientX - r.left, e.clientY - r.top];
  };
  const tap = (px, py) => {
    aim(px, py);
    const tg = game?.targets?.(), h = tg?.length && ray.intersectObjects(tg, false)[0];
    if (h) return game.pick(h.object);
    const i = pickStation(), f = i < 0 && pickFloor();
    if (i >= 0) return go(i);
    if (!f) return;
    keys.clear();
    goal = { ...f, stall: 0 };
    mark.position.set(f.x, 0.02, f.z);
    mark.visible = true;
    markT = 0.9;
  };
  const far = (p, n) => hypot(p[0] - down.p[0], p[1] - down.p[1]) > n;

  on(canvas, 'pointerdown', (e) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if (intro >= 0) intro = max(intro, 2.45);
    if (e.pointerType === 'mouse') canvas.focus({ preventScroll: true });
    engaged = true;
    audio();
    down = { p: xy(e), t: performance.now(), mouse: e.pointerType === 'mouse' };
    if (!game?.hold) return;
    aim(...down.p);
    if (pickStation() === game.i) (down.hold = true), game.act('e', true, e.timeStamp);
  });
  on(canvas, 'pointermove', (e) => {
    const p = xy(e);
    if (down?.mouse && !drag && !down.hold && far(p, 6)) {
      canvas.setPointerCapture(e.pointerId);
      canvas.style.cursor = 'grabbing';
      hintOff();
      drag = p;
    }
    if (drag) drag = p;
    else if (e.pointerType === 'mouse') hover = p;
  });
  on(canvas, 'pointerup', (e) => {
    if (!down) return;
    const p = xy(e);
    if (down.hold) game?.act('e', false, e.timeStamp);
    else if (drag) (drag = goal = null), (canvas.style.cursor = '');
    else if (!far(p, 10) && performance.now() - down.t < 800) hintOff(), tap(...p);
    down = null;
  });
  on(canvas, 'pointercancel', () => {
    if (down?.hold) game?.act('e', false);
    down = drag = null;
    canvas.style.cursor = '';
  });
  on(canvas, 'pointerleave', () => (hover = null));
  const KEY = { KeyW: 'f', ArrowUp: 'f', KeyS: 'b', ArrowDown: 'b', KeyA: 'l', ArrowLeft: 'l', KeyD: 'r', ArrowRight: 'r', ShiftLeft: 't', ShiftRight: 't', Space: 'j' };
  const gameKey = (e) => game && data.stations[game.i].game.act.find(([k]) => e.code === 'Key' + k.toUpperCase())?.[0];
  const ours = (e) => {
    const a = document.activeElement;
    if (a === canvas) return true;
    if (!(engaged || /^Key[WASD]$/.test(e.code)) || !inView || a?.closest('input, textarea, select, [contenteditable]')) return false;
    if (panel.contains(a)) return e.code !== 'Space' && e.code !== 'Enter';
    return !a || a === document.body || view.contains(a);
  };
  on(document, 'keydown', (e) => {
    if (e.key === 'Escape' && open >= 0) return dismiss(false);
    if (e.key === 'Enter' && open >= 0 && !game && !e.repeat && inView && data.stations[open].game && [document.body, canvas, null, S[open].lab].includes(document.activeElement)) return e.preventDefault(), startGame(open);
    const k = KEY[e.code], g = gameKey(e);
    if (!(k || g) || e.metaKey || e.ctrlKey || e.altKey || !ours(e)) return;
    e.preventDefault();
    if (intro >= 0) intro = max(intro, 2.45);
    engaged = true;
    hintOff();
    audio();
    const a = document.activeElement;
    if (a !== canvas && view.contains(a) && !panel.contains(a)) canvas.focus({ preventScroll: true });
    if (g) return e.repeat || game.act(g, true, e.timeStamp);
    if (k === 'j') return e.repeat || jump();
    keys.add(k);
    if (k !== 't') goal = null;
  });
  on(document, 'keyup', (e) => {
    const g = gameKey(e);
    if (g) game.act(g, false, e.timeStamp);
    keys.delete(KEY[e.code]);
  });
  on(window, 'blur', () => keys.clear());
  if (coarse) {
    const pad = el('div', 'ws-pad', view), base = el('div', 'ws-stick', pad, null, { role: 'img', 'aria-label': data.ui.stick }), knob = el('span', 'ws-knob', base);
    const jb = el('button', 'ws-jump', pad, data.ui.jump, { type: 'button' });
    let sid = null;
    const move = (e) => {
      const r = base.getBoundingClientRect(), R0 = r.width / 2;
      let x = (e.clientX - r.left - R0) / R0, y = (r.top + R0 - e.clientY) / R0;
      const m = hypot(x, y);
      if (m > 1) (x /= m), (y /= m);
      stick = { x, y };
      knob.style.transform = `translate(${x * R0 * 0.55}px,${-y * R0 * 0.55}px)`;
    };
    const end = (e) => e.pointerId === sid && ((sid = stick = null), (knob.style.transform = ''));
    on(base, 'pointerdown', (e) => {
      sid = e.pointerId;
      base.setPointerCapture(sid);
      engaged = true;
      goal = null;
      hintOff();
      audio();
      move(e);
    });
    on(base, 'pointermove', (e) => e.pointerId === sid && move(e));
    on(base, 'pointerup', end);
    on(base, 'pointercancel', end);
    on(jb, 'pointerdown', (e) => (e.preventDefault(), audio(), jump()));
    on(jb, 'click', (e) => e.detail || jump());
  }
  on(document, 'themechange', () => requestAnimationFrame(theme));
  on(darkQ, 'change', theme);
  on(document, 'visibilitychange', () => sync());

  const crash = (sp, sx, sz) => {
    bot.hit = 0.5;
    shake = max(shake, min(0.7, sp * 0.13));
    sfx('bump');
    setFace(sp > 4.6 ? 'dizzy' : 'wow', sp > 4.6 ? 1.2 : 0.5);
    puff(bot.x + sx * 0.45, bot.z + sz * 0.45, 3, 0.9);
  };
  const drive = (dt) => {
    let vt = 0, steer = 0;
    const f = keys.has('f'), b = keys.has('b'), l = keys.has('l'), r = keys.has('r'), tb = keys.has('t') ? TURBO : 1, sm = stick ? hypot(stick.x, stick.y) : 0;
    if (drag) {
      aim(...drag);
      const p = pickFloor();
      if (p) goal = { ...p, stall: 0, near: 0.6 };
    }
    if (f || b || l || r) {
      vt = (f - b) * (b && !f ? VMAX * 0.55 : VMAX * tb);
      steer = l - r;
    } else if (sm > 0.15) {
      const n = hypot(DIR.x, DIR.z), ux = -DIR.x / n, uz = -DIR.z / n;
      const diff = wrap(atan2(ux * stick.y - uz * stick.x, uz * stick.y + ux * stick.x) - bot.h);
      steer = clamp(diff * 3, -1, 1);
      vt = VMAX * min(sm, 1) * max(0, 1 - abs(diff) / 1.2);
    } else if (goal) {
      const d = hypot(goal.x - bot.x, goal.z - bot.z), w = d > 0.3 && via(goal.x, goal.z);
      if (d > (goal.near || 0.25)) {
        const diff = wrap(atan2((w ? w.x : goal.x) - bot.x, (w ? w.z : goal.z) - bot.z) - bot.h);
        steer = clamp(diff * 3, -1, 1);
        vt = VMAX * tb * clamp(d / 1.8, 0.3, 1) * max(0, 1 - abs(diff) / 1.2);
        goal.stall = abs(diff) < 0.5 && abs(bot.v) < 0.25 ? goal.stall + dt : 0;
        if (goal.stall > 1.2 && !drag) goal = null;
      } else if (goal.face != null) {
        const diff = wrap(goal.face - bot.h);
        steer = clamp(diff * 3, -1, 1);
        if (abs(diff) < 0.04) (arrive = goal.si), (goal = null);
      } else if (!drag) goal = null;
    }
    const v0 = bot.v;
    bot.v = toward(bot.v, vt, (!vt ? 6 : vt * bot.v < 0 || abs(vt) < abs(bot.v) ? 12 : 7) * dt);
    const a = (bot.v - v0) / max(dt, 1e-4), w = steer * 2.6 * (0.85 + 0.15 * min(abs(bot.v) / 2, 1));
    bot.h += w * dt;
    const sx = sin(bot.h), sz = cos(bot.h), lx = PW / 2 - RR, lz = PD / 2 - RR;
    bot.x += sx * bot.v * dt;
    bot.z += sz * bot.v * dt;
    const hit = (n) => {
      const d = sx * n[0] + sz * n[1];
      bot.v *= 1 - min(1, abs(d) * 6 * dt);
      if (d * sign(v0) < -0.6 && abs(v0) > 2.6 && bot.hit <= 0) crash(abs(v0), sx * sign(v0), sz * sign(v0));
    };
    for (const s of S) {
      const n = collide(s, bot, RR);
      if (n) hit(n);
    }
    if (abs(bot.x) > lx) hit([-sign(bot.x), 0]);
    if (abs(bot.z) > lz) hit([0, -sign(bot.z)]);
    bot.x = clamp(bot.x, -lx, lx);
    bot.z = clamp(bot.z, -lz, lz);
    bot.hit -= dt;
    bot.steer = steer;
    bot.turbo = tb > 1 && abs(bot.v) > VMAX * 1.05;
    if (bot.turbo && bot.y < 0.05 && (bot.trail -= dt) < 0) (bot.trail = 0.05), puff(bot.x - sx * 0.55, bot.z - sz * 0.55, 1, 0.3);
    const k = 1 - exp(-8 * dt), spin = (bot.v * dt) / 0.19, diffW = (w * 0.42 * dt) / 0.19;
    bot.roll += (clamp(-w * bot.v * 0.03, -0.12, 0.12) - bot.roll) * k;
    bot.pitch += (clamp(-a * 0.012, -0.1, 0.1) - bot.pitch) * k;
    bot.wl += spin - diffW;
    bot.wr += spin + diffW;
    if (abs(a) > 5 && vt && abs(bot.v) < 3 && rnd() < 0.5) puff(bot.x - sx * 0.5, bot.z - sz * 0.5, 1, 0.4);
    return abs(bot.v) > 0.01 || w !== 0;
  };

  const push = (dt) => {
    let moving = false;
    const bvx = sin(bot.h) * bot.v, bvz = cos(bot.h) * bot.v;
    for (const c of crates) {
      const dx = c.x - bot.x, dz = c.z - bot.z, d = hypot(dx, dz), mn = RR + c.r;
      if (d >= mn || d < 1e-4 || bot.y > c.y + c.h * 0.85) continue;
      const nx = dx / d, nz = dz / d, pen = mn - d, rel = (bvx - c.vx) * nx + (bvz - c.vz) * nz;
      c.x += nx * pen * 0.85;
      c.z += nz * pen * 0.85;
      bot.x -= nx * pen * 0.15;
      bot.z -= nz * pen * 0.15;
      if (rel > 0) (c.vx += nx * rel * 1.25), (c.vz += nz * rel * 1.25), (c.spin += (bvx * nz - bvz * nx) * 0.9), (bot.v *= 0.97);
      if (rel > 2.6 && !c.air) {
        const yw = c.o.rotation.y, lx = nx * cos(yw) - nz * sin(yw), lz = nx * sin(yw) + nz * cos(yw), k = 6 + rnd() * 4;
        Object.assign(c, { air: true, vy: 1.6 + rel * 0.45, wx: lz * k, wz: -lx * k });
        sfx('knock');
      }
    }
    for (let i = 0; i < crates.length; i++)
      for (let j = i + 1; j < crates.length; j++) {
        const a = crates[i], b = crates[j], dx = b.x - a.x, dz = b.z - a.z, d = hypot(dx, dz), mn = a.r + b.r;
        if (d >= mn || d < 1e-4) continue;
        const nx = dx / d, nz = dz / d, pen = (mn - d) / 2, rel = (a.vx - b.vx) * nx + (a.vz - b.vz) * nz;
        a.x -= nx * pen;
        a.z -= nz * pen;
        b.x += nx * pen;
        b.z += nz * pen;
        if (rel > 0) (a.vx -= nx * rel * 0.9), (a.vz -= nz * rel * 0.9), (b.vx += nx * rel * 0.9), (b.vz += nz * rel * 0.9);
      }
    const fr = exp(-2.8 * dt);
    for (const c of crates) {
      c.x += c.vx * dt;
      c.z += c.vz * dt;
      c.vx *= fr;
      c.vz *= fr;
      c.spin *= fr;
      for (const s of S) {
        const n = collide(s, c, c.r), vn = n ? c.vx * n[0] + c.vz * n[1] : 0;
        if (vn < 0) (c.vx -= 1.4 * vn * n[0]), (c.vz -= 1.4 * vn * n[1]);
      }
      const lx = PW / 2 - c.r, lz = PD / 2 - c.r, sp = hypot(c.vx, c.vz);
      if (abs(c.x) > lx) (c.x = sign(c.x) * lx), (c.vx *= -0.4);
      if (abs(c.z) > lz) (c.z = sign(c.z) * lz), (c.vz *= -0.4);
      if (c.air) {
        c.vy -= 30 * dt;
        c.y += c.vy * dt;
        c.tx += c.wx * dt;
        c.tz += c.wz * dt;
        if (c.y <= 0) {
          c.y = 0;
          if (c.vy < -3) (c.vy *= -0.3), (c.wx *= 0.5), (c.wz *= 0.5), puff(c.x, c.z, 2, 0.5), sfx('knock');
          else Object.assign(c, { vy: 0, air: false, tx: wrap(c.tx), tz: wrap(c.tz) });
        }
        moving = true;
      } else {
        const q = PI / 2, sn = (a) => round(a / q) * q, ct = (a) => clamp(round(a / q), -1, 1) * q;
        const [gx, gz] = c.cone ? (abs(c.tx) >= abs(c.tz) ? [ct(c.tx), 0] : [0, ct(c.tz)]) : [sn(c.tx), sn(c.tz)], e = min(1, dt * 12);
        c.tx += (gx - c.tx) * e;
        c.tz += (gz - c.tz) * e;
        if (abs(gx - c.tx) + abs(gz - c.tz) > 0.002) moving = true;
      }
      const lie = c.cone && (abs(c.tx) > 1 || abs(c.tz) > 1);
      c.ph += ((lie ? 0.25 : c.h / 2) - c.ph) * min(1, dt * 10);
      c.o.position.set(c.x, 0, c.z);
      c.o.rotation.y += c.spin * dt;
      c.p.position.y = c.y + c.ph;
      c.p.rotation.set(c.tx + (c.cone && !lie && !c.air ? sin(clock * 18) * min(sp, 2) * 0.05 : 0), 0, c.tz);
      if (sp > 0.02 || abs(c.spin) > 0.02) moving = true;
    }
    return moving;
  };

  const zones = () => {
    if (open >= 0 && rectDist(S[open], bot.x, bot.z) > 2.2) closePanel();
    if (dismissed >= 0 && rectDist(S[dismissed], bot.x, bot.z) > 2.2) dismissed = -1;
    if (arrive >= 0) {
      if (arrive !== open) openPanel(arrive);
      arrive = -1;
      return;
    }
    let near = -1, nd = 1e9;
    for (const s of S) {
      const d = hypot(s.pad.x - bot.x, s.pad.z - bot.z);
      if (d < nd && rectDist(s, bot.x, bot.z) < 1.3) (nd = d), (near = s.i);
    }
    if (near >= 0 && near !== open && near !== dismissed && abs(bot.v) < 0.9 && (!goal || goal.si === near) && bot.on && !bot.drop) openPanel(near);
  };

  const setFace = (e, t) => ((expr = e), (exprT = t));
  const drawFace = () => {
    const e = exprT > 0 ? expr : bot.bt > 0 ? 'blink' : bot.turbo ? 'focus' : 'idle';
    const lx = round(look * 7), col = '#' + M.eye.color.getHexString(THREE.SRGBColorSpace), key = e + lx + col;
    if (key === faceKey) return;
    faceKey = key;
    fx.clearRect(0, 0, 128, 64);
    Object.assign(fx, { fillStyle: col, strokeStyle: col, lineWidth: 6, lineCap: 'round', lineJoin: 'round' });
    for (const d of [-1, 1]) {
      const x = 64 + d * 23 + lx, y = 32, hh = { blink: 2, focus: 5 }[e] ?? 13;
      fx.beginPath();
      if (e === 'happy') fx.moveTo(x - 10, y + 6), fx.quadraticCurveTo(x, y - 14, x + 10, y + 6), fx.stroke();
      else if (e === 'wow') fx.arc(x, y, 11, 0, 2 * PI), fx.stroke();
      else if (e === 'dizzy') fx.moveTo(x - 8, y - 8), fx.lineTo(x + 8, y + 8), fx.moveTo(x + 8, y - 8), fx.lineTo(x - 8, y + 8), fx.stroke();
      else fx.roundRect(x - 8, y - hh, 16, hh * 2, min(6, hh)), fx.fill();
    }
    face.material.map.needsUpdate = true;
    dirty = true;
  };
  const jump = () => {
    if (!bot.on || bot.drop) return;
    Object.assign(bot, { vy: 8.4, drop: true, sqv: bot.sqv - 1.8 });
    setFace('wow', 0.45);
    sfx('jump');
    hintOff();
  };
  const animateBot = (dt) => {
    if (bot.drop) {
      bot.vy -= 30 * dt;
      bot.y += bot.vy * dt;
      if (bot.y <= 0) {
        bot.y = 0;
        if (bot.vy < -2.2) {
          bot.sqv += -bot.vy * 0.11;
          puff(bot.x, bot.z, bot.vy < -6 ? 8 : 3, 1.2);
          sfx('land', min(1, -bot.vy / 10));
          if (bot.vy < -7) shake = max(shake, min(0.8, -bot.vy * 0.03));
          bot.vy *= -0.36;
        } else (bot.vy = 0), (bot.drop = false);
      }
    }
    bot.sqv += (-150 * bot.sq - 11 * bot.sqv) * dt;
    bot.sq += bot.sqv * dt;
    R.position.set(bot.x, bot.y, bot.z);
    R.rotation.y = bot.h;
    lean.rotation.set(bot.pitch, 0, bot.roll);
    lean.position.y = 0.19 + (reduce ? 0 : abs(sin(clock * 16)) * 0.018 * min(abs(bot.v) / VMAX, 1));
    sq.scale.set(1 + bot.sq * 0.5, 1 - bot.sq, 1 + bot.sq * 0.5);
    wheels.forEach((w, i) => (w.rotation.x = i % 2 ? bot.wr : bot.wl));
    exprT -= dt;
    look += (bot.steer - look) * min(1, dt * 6);
    if (reduce) return drawFace();
    if ((bot.blink -= dt) < 0) (bot.blink = 2 + rnd() * 3.5), (bot.bt = 0.13);
    bot.bt -= dt;
    drawFace();
    M.tip.color.copy(P.acc).lerp(M.eye.color, 0.5 + 0.5 * sin(clock * (bot.turbo ? 16 : 3)));
  };

  const cameraStep = (dt) => {
    const g = goalCam;
    if (open >= 0 && focus) Object.assign(g, focus);
    else {
      const k = wide ? 0.22 : 0.42;
      g.t.set(C0.x + (bot.x - C0.x) * k, C0.y, C0.z + (bot.z - C0.z) * k);
      Object.assign(g, { d: base.d * (wide ? 1 : 0.92), ox: base.ox, oy: base.oy });
    }
    const e = reduce || !ready ? 1 : 1 - exp(-2.6 * dt);
    const moved = cs.t.distanceToSquared(g.t) + abs(cs.d - g.d) + abs(cs.ox - g.ox) + abs(cs.oy - g.oy) > 1e-4;
    cs.t.lerp(g.t, e);
    for (const k of ['d', 'ox', 'oy']) cs[k] += (g[k] - cs[k]) * e;
    const j = reduce ? 0 : shake * 12;
    if (intro >= 0) {
      const e = ease.io(seg(intro, 0, 2.8)), e0 = asin(DIR.y), el = e0 + (1.36 - e0) * (1 - e), az = AZ + 0.9 * (1 - e);
      tdir.set(sin(az) * cos(el), sin(el), cos(az) * cos(el));
      place(cs.t, cs.d * (1 + 0.55 * (1 - e)), cs.ox * e + sin(clock * 53) * j * 0.5, cs.oy * e + sin(clock * 71) * j * 0.5, tdir);
      return true;
    }
    place(cs.t, cs.d, cs.ox + sin(clock * 53) * j * 0.5, cs.oy + sin(clock * 71) * j * 0.5);
    return moved || j > 0;
  };

  const placeLabels = () => {
    const xMin = (wide ? W * 0.4 : 0) + 8, done = [];
    for (const s of [...S].sort((a, b) => b.top.z - a.top.z)) {
      const [x, y] = proj(s.top), hw = s.hw || 50, hh = s.hh || 28;
      let lift = 0;
      for (const o of done) if (abs(o[0] - x) < hw + o[2] + 6 && y - lift - hh - 14 < o[1] + 4 && y - lift > o[1] - o[3] - 18) lift = y - (o[1] - o[3] - 18);
      const under = cardR && x + hw > cardR[0] - 8 && y > cardR[1] - 8 && x - hw < cardR[2];
      const top = hudR && x + hw > hudR[0] - 8 && y - lift - hh - 14 < hudR[1] + 6;
      const hid = pv.z > 1 || x - hw < xMin || x + hw > W - 8 || y - lift - hh - 14 < 4 || y > H - 8 || !!under || !!top;
      if (hid !== s.hid) s.lab.classList.toggle('ws-off', (s.hid = hid));
      if (hid) continue;
      done.push([x, y - lift - 14, hw, hh]);
      const tx = round(x), ty = round(y), tl = round(lift);
      if (tx === s.lx && ty === s.ly && tl === s.ll) continue;
      Object.assign(s, { lx: tx, ly: ty, ll: tl });
      s.lab.style.transform = `translate3d(${tx}px,${ty}px,0)`;
      s.lab.style.setProperty('--lift', tl + 'px');
    }
  };

  const render = () => {
    renderer.render(scene, cam);
    placeLabels();
    if (ready) return;
    ready = true;
    root.classList.add('ws-ready');
    loading.remove();
  };

  const glowStep = (dt) => {
    let any = false;
    for (const s of S) {
      const t = bot.on && rectDist(s, bot.x, bot.z) < 1.7 ? 0.34 : seen.has(s.id) ? 0.14 : 0;
      if (abs(t - s.glowA) < 0.003) continue;
      s.glowA += (t - s.glowA) * min(1, dt * 4);
      s.glowM.opacity = s.glowA;
      any = true;
    }
    return any;
  };
  const world = [floorM, gridA, gridB, haloM];
  const introStep = () => {
    const t = intro, f = max(0.001, ease.back(seg(t, 0, 0.8)));
    for (const o of world) o.scale.set(f, 1, f);
    S.forEach((s, i) => {
      const t0 = 0.55 + i * 0.3, k = seg(t, t0, 0.45), q = sin(seg(t, t0 + 0.45, 0.32) * PI) * 0.13;
      s.g.visible = k > 0;
      s.g.position.y = 3.4 * (1 - k * k);
      s.g.scale.set(1 + q * 0.5, 1 - q, 1 + q * 0.5);
      s.num.visible = s.glow.visible = k >= 1;
      if (k < 1 || s.landed) return;
      s.landed = true;
      for (const [a, b] of [[0, 1], [2, 1], [0, 3], [2, 3]]) {
        const c = toWorld(s, s.b[a], 0, s.b[b]);
        puff(c.x, c.z, 2, 1.1);
      }
      shake = max(shake, 0.16);
      sfx('thunk');
    });
    rings.visible = t > 1.6;
    pathR = seg(t, 1.6, 0.9);
    cableM.visible = gate.visible = t > 1.95;
    crates.forEach((c, i) => {
      if (t < 2.05 + i * 0.07) return void (c.o.visible = false);
      if (!c.o.visible) (c.o.visible = true), Object.assign(c, { y: 2.6 + rnd(), vy: 0, air: true, wx: (rnd() - 0.5) * 4, wz: (rnd() - 0.5) * 4 });
    });
    if (t < 3.4) return;
    intro = -1;
    view.classList.remove('ws-intro');
    setFace('happy', 1.4);
    try {
      sessionStorage.setItem('ws-intro', '1');
    } catch {}
  };
  const frame = (dt) => {
    clock += dt;
    if (intro >= 0 && ready) (intro += dt), introStep();
    if (ready && !bot.on && (intro < 0 || intro >= 2.5)) {
      bot.on = R.visible = true;
      bot.drop = !reduce;
      bot.y = reduce ? 0 : 7;
    }
    let busy = dirty || !reduce;
    if (!reduce) {
      const gd = hs > 0 ? ((hs -= dt), 0) : dt;
      for (const s of S) s.tick(clock, gd);
      net(gd);
      layDashes((clock * 1.2) % ND);
    }
    if (bot.on) busy = drive(dt) | busy;
    if (bot.on || intro >= 0) busy = push(dt) | busy;
    if (bot.on) animateBot(dt), zones();
    if (game) refreshGame(dt);
    busy = glowStep(dt) | busy;
    if (hover) {
      aim(...hover);
      const tg = game?.targets?.(), t = tg?.length && ray.intersectObjects(tg, false).length;
      canvas.style.cursor = drag ? 'grabbing' : t || pickStation() >= 0 ? 'pointer' : '';
      hover = null;
    }
    if (markT > 0) {
      markT -= dt;
      mark.visible = markT > 0;
      M.mark.opacity = max(0, markT / 0.9);
      mark.scale.setScalar(1 + (1 - markT / 0.9) * 0.7);
      busy = true;
    }
    dustStep(dt);
    busy = confStep(dt) | busy;
    busy = popStep(dt) | busy;
    shake = max(0, shake - dt * 1.8);
    busy = cameraStep(dt) | busy;
    if (busy || bot.drop) render();
    dirty = false;
  };

  const loop = (now) => {
    raf = requestAnimationFrame(loop);
    frame(last ? min((now - last) / 1000, 1 / 30) : 1 / 60);
    last = now;
  };
  const sync = () => {
    const run = vis && !document.hidden && !dead;
    if (run && !raf) (last = 0), (raf = requestAnimationFrame(loop)), sound && ax?.resume();
    else if (!run && raf) cancelAnimationFrame(raf), (raf = 0), ax?.suspend();
  };

  const size = () => {
    W = max(1, stage.clientWidth);
    H = max(1, stage.clientHeight);
    wide = wideQ.matches;
    renderer.setPixelRatio(min(devicePixelRatio || 1, coarse ? 1.5 : 1.75));
    renderer.setSize(W, H, false);
    cam.aspect = W / H;
    const e = clamp(0.72 + (1 - ((wide ? 0.6 : 1) * W) / H) * 0.7, 0.72, 0.95);
    DIR.set(sin(AZ) * cos(e), sin(e), cos(AZ) * cos(e));
    base = fit(corners, C0, rect(false));
    measure();
    if (open >= 0) measureCard(), frameOpen();
    dirty = true;
  };
  const ro = new ResizeObserver(() => {
    size();
    if (!raf && ready) cameraStep(1), render();
  });
  const io = new IntersectionObserver(([e]) => ((vis = e.isIntersecting), (inView = e.intersectionRatio >= 0.5), sync()), { rootMargin: '80px', threshold: [0, 0.5, 1] });

  tourUI();
  sndUI();
  theme();
  size();
  for (const s of S) s.tick(0, reduce ? 1 : 0);
  net(0);
  dustStep(0);
  drawNums();
  document.fonts?.load(`500 44px ${mono}`).then(drawNums, () => {});
  if (intro >= 0) view.classList.add('ws-intro'), introStep();
  cameraStep(1);
  ro.observe(stage);
  io.observe(stage);
  requestAnimationFrame(() => dead || (cameraStep(1), render()));

  return {
    destroy() {
      if (dead) return;
      dead = true;
      cancelAnimationFrame(raf);
      raf = 0;
      ac.abort();
      ax?.close();
      ro.disconnect();
      io.disconnect();
      const bin = new Set();
      scene.traverse((o) => {
        if (o.isInstancedMesh) o.dispose();
        if (o.geometry) bin.add(o.geometry);
        for (const m of [].concat(o.material || [])) bin.add(m), m.map && bin.add(m.map);
      });
      for (const x of bin) x.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      view.remove();
      root.classList.remove('ws-ready');
    },
  };
}

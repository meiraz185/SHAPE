/* ==========================================================================
   FEAR TAKES SHAPE — anatomy.js
   The anatomical feature library: eyes, mouths and teeth, horns, legs and
   feet, arms and hands, claws, fur and hair, and other growths.

   Every feature is a small bag of numbers attached to the body in polar
   coordinates (angle + depth relative to the body radius), so it follows
   every deformation of the silhouette. Each frame a feature is "rigged"
   into primitives (tubes, blobs, claws, strands, eyes, mouths) that share
   one light direction, one palette and one ink treatment. The same rig is
   used for drawing, hit-testing and containment.
   ========================================================================== */
(function () {
  'use strict';
  const FTS = window.FTS;
  const { clamp, lerp, angDiff } = FTS.M;
  const TAU = FTS.TAU;
  const INK = (a) => `rgba(234,229,219,${Math.max(0, a)})`;
  const SOOT = (a) => `rgba(3,3,3,${Math.max(0, a)})`;
  const L = { x: -0.55, y: -0.83 };              // shared light, upper left
  const ZERO = { bend: 0, curl: 0, len: 1, knee: 0, jaw: 0, sway: 0 };

  /* ---------------- library ---------------- */
  // labels live in copy.js (FTS.COPY.features); variants map to the builders below
  const LIB = {
    EYES: [
      { key: 'eye-red', type: 'eyes', variant: 'red' },
      { key: 'eye-narrow', type: 'eyes', variant: 'narrow' },
      { key: 'eye-round', type: 'eyes', variant: 'round' },
      { key: 'eye-irregular', type: 'eyes', variant: 'irregular' },
      { key: 'eye-slit', type: 'eyes', variant: 'slit' },
      { key: 'eye-hollow', type: 'eyes', variant: 'hollow' },
      // v12 · legends
      { key: 'eye-reptile', type: 'eyes', variant: 'reptile' },
      { key: 'eye-giant', type: 'eyes', variant: 'giant' },
      { key: 'eye-ember', type: 'eyes', variant: 'ember' },
      { key: 'eye-cluster', type: 'eyes', variant: 'multi' },
    ],
    TEETH: [
      { key: 'mouth-fangs', type: 'mouth', variant: 'fangs' },
      { key: 'mouth-rows', type: 'mouth', variant: 'rows' },
      { key: 'mouth-triangle', type: 'mouth', variant: 'triangle' },
      { key: 'mouth-wide', type: 'mouth', variant: 'huge' },
      { key: 'mouth-small', type: 'mouth', variant: 'small' },
      { key: 'mouth-asym', type: 'mouth', variant: 'asym' },
    ],
    HORNS: [
      { key: 'horn-long', type: 'horn', variant: 'long' },
      { key: 'horn-short', type: 'horn', variant: 'short' },
      { key: 'horn-twisted', type: 'horn', variant: 'twisted' },
      { key: 'horn-branch', type: 'horn', variant: 'branch' },
      { key: 'horn-thick', type: 'horn', variant: 'thick' },
      { key: 'horn-irregular', type: 'horn', variant: 'irregular' },
      // v12 · legends
      { key: 'antler', type: 'horn', variant: 'antler' },
      { key: 'branches', type: 'horn', variant: 'twigs' },
      { key: 'antenna', type: 'antenna', variant: 'feather' },
    ],
    LIMBS: [
      { key: 'leg-bigfoot', type: 'leg', variant: 'bigfoot' },
      { key: 'arm-bighand', type: 'arm', variant: 'bighand' },
      { key: 'arm-thin', type: 'arm', variant: 'thin' },
      { key: 'leg-animal', type: 'leg', variant: 'animal' },
      { key: 'leg-muscular', type: 'leg', variant: 'muscular' },
      { key: 'tentacle', type: 'tendril', variant: 'tentacle' },
      // v12 · legends
      { key: 'leg-bigfeet', type: 'leg', variant: 'bigfeet' },
      { key: 'arm-long', type: 'arm', variant: 'elongated' },
    ],
    // v12 · long organic forms: necks, tails, fins, wings, roots, heavy tentacles
    FORMS: [
      { key: 'neck', type: 'neck', variant: 'long' },
      { key: 'tail-curved', type: 'tail', variant: 'curl' },
      { key: 'fin', type: 'fin', variant: 'ray' },
      { key: 'wing', type: 'wing', variant: 'moth' },
      { key: 'roots', type: 'roots', variant: 'gnarled' },
      { key: 'tentacle-heavy', type: 'tendril', variant: 'heavy' },
    ],
    CLAWS: [
      { key: 'claw-curved', type: 'claws', variant: 'curved' },
      { key: 'claw-nails', type: 'claws', variant: 'nails' },
      { key: 'claw-talons', type: 'claws', variant: 'talons' },
      { key: 'claw-fingers', type: 'claws', variant: 'fingers' },
      { key: 'claw-shards', type: 'claws', variant: 'shards' },
    ],
    FUR: [
      { key: 'fur-tangled', type: 'fur', variant: 'long' },
      { key: 'fur-thick', type: 'fur', variant: 'thick' },
      { key: 'fur-sparse', type: 'fur', variant: 'sparse' },
      { key: 'fur-patches', type: 'fur', variant: 'patches' },
      { key: 'fur-rough', type: 'fur', variant: 'rough' },
      { key: 'fur-hanging', type: 'fur', variant: 'hanging' },
      // v12 · legends
      { key: 'hair-long', type: 'fur', variant: 'veil' },
      { key: 'moss', type: 'fur', variant: 'moss' },
    ],
    // v12 · what surrounds a body: leaves, fabric, ghostly forms, flames, lights, particles
    AURA: [
      { key: 'leaves', type: 'leaves', variant: 'serrated' },
      { key: 'drape', type: 'drape', variant: 'silk' },
      { key: 'wraith', type: 'wraith', variant: 'trail' },
      { key: 'flame', type: 'flame', variant: 'tongues' },
      { key: 'lights', type: 'lights', variant: 'orbs' },
      { key: 'particles', type: 'particles', variant: 'motes' },
    ],
  };
  const CAT_OF_TYPE = { eyes: 'EYES', mouth: 'TEETH', horn: 'HORNS', antenna: 'HORNS', leg: 'LIMBS', arm: 'LIMBS', tendril: 'LIMBS', neck: 'FORMS', tail: 'FORMS', fin: 'FORMS', wing: 'FORMS', roots: 'FORMS', claws: 'CLAWS', fur: 'FUR', leaves: 'AURA', drape: 'AURA', wraith: 'AURA', flame: 'AURA', lights: 'AURA', particles: 'AURA' };
  const CATS = Object.keys(LIB);
  const ITEMS = {};
  for (const c of CATS) for (const it of LIB[c]) ITEMS[it.key] = Object.assign({ cat: c, get label() { return (FTS.COPY && FTS.COPY.features[it.key]) || it.key; } }, it);

  // features that grow out of the silhouette (vs. sit on the surface)
  const RIM = new Set(['horn', 'leg', 'arm', 'talons', 'spikes', 'tendril', 'tail', 'protrusion', 'claws',
    'antenna', 'neck', 'fin', 'wing', 'roots', 'leaves', 'drape', 'wraith', 'flame', 'lights', 'particles']);
  const SURFACE = new Set(['eyes', 'mouth', 'texture']);
  const LIMBLIKE = new Set(['leg', 'arm', 'tail', 'tendril']);
  const ELONGATED = new Set(['horn', 'leg', 'arm', 'talons', 'spikes', 'tendril', 'tail', 'fur', 'claws', 'antenna', 'neck', 'fin', 'wing', 'roots', 'wraith']);
  // v12 · how the new forms move (behavior.js): MOVING bend like limbs, FLOWING sway like hair
  const MOVING = new Set(['antenna', 'neck', 'fin', 'wing', 'roots']);
  const FLOWING = new Set(['leaves', 'drape', 'wraith', 'flame', 'lights', 'particles']);
  // fur that sits on the surface in patches rather than growing from the contour
  const PATCHY = new Set(['patches', 'moss']);
  function isPatchy(it) { return it && it.type === 'fur' && PATCHY.has(it.variant); }
  function isRim(f) { return RIM.has(f.type) || (f.type === 'fur' && !PATCHY.has(f.variant) && f.variant !== 'limb' && f.depth > 0.7); }

  /* ---------------- creation ---------------- */
  function create(key, rng, angle, depth, extra = {}) {
    const it = ITEMS[key];
    const f = {
      id: FTS.uid(), type: it.type, variant: it.variant, key, seed: Math.floor(rng() * 1e9),
      angle, angleT: angle, depth, depthT: depth,
      rot: 0, rotT: 0, scale: 0.3, scaleT: 1, len: 1, lenT: 1, grow: 0,
      side: rng() < 0.5 ? -1 : 1,
    };
    const DEF = { eyes: 1.3, mouth: 1.3, horn: 1.15, claws: 1.1 };
    if (extra.scale != null) f.scaleT = extra.scale;
    else if (DEF[it.type]) f.scaleT = DEF[it.type];
    if (it.type === 'tendril') {
      const heavy = it.variant === 'heavy';
      const g = FTS.Gen.tendril(rng, angle, heavy ? 1.8 : 1.3, 0, { width: heavy ? 0.21 : 0.13 });
      Object.assign(f, { length: 0.15, lengthT: heavy ? 1.8 : 1.3, bend: 0, bendT: 0, curl: heavy ? g.curl * 1.5 : g.curl, width: heavy ? 0.21 : 0.13, wave: heavy ? g.wave * 0.7 : g.wave, rings: true, tip: 'taper', suckers: true });
    }
    if (it.type === 'texture') Object.assign(f, { kind: it.variant, radius: 0.3, dir: rng() * TAU, density: 1 });
    return Object.assign(f, extra);
  }

  /* ---------------- geometry helpers ---------------- */
  function anchor(c, f, da = 0) {
    const a = f.angle + da;
    const r = c.radiusAt(a) * f.depth;
    const rim = f.depth > 0.72;
    return { x: Math.cos(a) * r, y: Math.sin(a) * r, dir: (rim ? c.normalAngle(a) : a) + f.rot, rim };
  }
  // a chain of segments → centreline points with half-widths
  function chain(x, y, dir, segs) {
    const pts = [{ x, y, w: segs[0][1], dir }];
    for (const s of segs) {
      const [len, w0, w1, turn, bulge = 0] = s;
      const n = Math.max(3, Math.round(len / 0.045));
      for (let k = 1; k <= n; k++) {
        const u = k / n;
        dir += turn / n;
        x += Math.cos(dir) * len / n; y += Math.sin(dir) * len / n;
        pts.push({ x, y, w: lerp(w0, w1, u) + Math.sin(u * Math.PI) * bulge, dir });
      }
    }
    return { pts, dir, x, y };
  }
  function rng(seed) { return FTS.mulberry32(seed >>> 0); }

  /* ---------------- rig builders ---------------- */
  // all sizes are in body-radius units before f.scale
  const HORN = {
    long: [{ L: 1.25, w: 0.16, curl: 1.7 }],
    short: [{ L: 0.48, w: 0.15, curl: 0.35 }],
    asym: [{ L: 1.1, w: 0.15, curl: 1.5, da: -0.22 }, { L: 0.46, w: 0.11, curl: -0.9, da: 0.26 }],
    twisted: [{ L: 1.05, w: 0.15, curl: 0.9, twist: 1 }],
    branch: [{ L: 1.05, w: 0.13, curl: 0.5, tines: [[0.38, 0.55, 0.42], [0.62, -0.6, 0.36], [0.8, 0.5, 0.22]] }],
    thick: [{ L: 0.78, w: 0.27, curl: 2.7 }],
    irregular: [{ L: 0.5, w: 0.24, curl: 0.4, lumps: 1 }],
    cluster: [{ L: 0.42, w: 0.09, curl: 0.5, da: -0.36 }, { L: 0.62, w: 0.1, curl: 0.3, da: -0.12 }, { L: 0.5, w: 0.09, curl: -0.4, da: 0.12 }, { L: 0.34, w: 0.08, curl: -0.6, da: 0.34 }],
    // v12 · bark: antler-like crowns and branches (Leshy)
    antler: [{ L: 1.2, w: 0.085, curl: 0.3, bark: true, twigs: true, tines: [[0.2, 0.8, 0.42], [0.36, -0.75, 0.5], [0.52, 0.7, 0.4], [0.68, -0.65, 0.32], [0.84, 0.55, 0.22]] }],
    twigs: [
      { L: 0.82, w: 0.07, curl: 0.9, da: -0.3, bark: true, twigs: true, tines: [[0.5, 0.65, 0.32]] },
      { L: 1.15, w: 0.08, curl: -0.35, bark: true, twigs: true, tines: [[0.38, -0.7, 0.36], [0.7, 0.6, 0.26]] },
      { L: 0.68, w: 0.06, curl: -1.0, da: 0.32, bark: true, twigs: true, tines: [[0.55, -0.55, 0.26]] },
    ],
  };
  const LEG = {
    bigfoot: { segs: [[0.48, 0.21, 0.18, 0.25], [0.46, 0.18, 0.14, -0.5]], foot: { len: 0.58, h: 0.16, toes: 5 }, fur: 0.13 },
    muscular: { segs: [[0.44, 0.26, 0.2, 0.2], [0.42, 0.2, 0.11, -0.45, 0.06]], foot: { len: 0.3, h: 0.13, toes: 0, hoof: true } },
    long: { segs: [[0.55, 0.07, 0.06, 0.65], [0.65, 0.06, 0.045, -1.15], [0.52, 0.045, 0.028, 0.75]], foot: { len: 0.14, h: 0.035, toes: 0, claw: 0.14 } },
    animal: { segs: [[0.38, 0.18, 0.13, -0.6], [0.38, 0.12, 0.075, 1.35], [0.3, 0.075, 0.065, -0.75]], foot: { len: 0.26, h: 0.09, toes: 4, pads: true, claws: 0.08 } },
    bigfeet: { segs: [[0.38, 0.14, 0.12, 0.2], [0.38, 0.12, 0.1, -0.35]], foot: { len: 0.82, h: 0.22, toes: 4 } },
    clawed: { segs: [[0.42, 0.15, 0.12, 0.25], [0.42, 0.12, 0.09, -0.45]], foot: { len: 0.42, h: 0.12, toes: 4, claws: 0.2 } },
  };
  const ARM = {
    thin: { segs: [[0.62, 0.06, 0.05, 0.35], [0.62, 0.05, 0.035, -0.6]], hand: { palm: 0.08, n: 4, flen: 0.17, fw: 0.018, spread: 0.9 } },
    bighand: { segs: [[0.42, 0.11, 0.09, 0.3], [0.4, 0.09, 0.075, -0.5]], hand: { palm: 0.2, n: 5, flen: 0.3, fw: 0.042, spread: 1.3 } },
    irregular: { segs: [[0.45, 0.09, 0.07, 0.3], [0.42, 0.07, 0.055, -0.55]], hand: { palm: 0.12, n: 6, flen: 0.24, fw: 0.03, spread: 1.6, irregular: true } },
    elongated: { segs: [[0.45, 0.08, 0.06, 0.3], [0.42, 0.06, 0.045, -0.5]], hand: { palm: 0.1, n: 4, flen: 0.58, fw: 0.022, spread: 1.0, joints: 3 } },
    claws: { segs: [[0.45, 0.1, 0.08, 0.3], [0.42, 0.08, 0.062, -0.5]], hand: { palm: 0.13, n: 4, flen: 0.2, fw: 0.033, spread: 1.1, claws: 0.22 } },
    nails: { segs: [[0.45, 0.09, 0.07, 0.3], [0.42, 0.07, 0.056, -0.5]], hand: { palm: 0.13, n: 5, flen: 0.26, fw: 0.033, spread: 1.2, nails: true } },
  };
  const EYES = {           // each "+" adds one eye; several can be added
    red: [{ x: 0, y: 0, s: 0.11, asp: 0.5, sk: 0.15, tilt: 0.12, pupil: 'slit', red: true }],
    narrow: [{ x: 0, y: 0, s: 0.135, asp: 0.2, sk: 0.28, tilt: 0.26, pupil: 'slit', brow: 1 }],
    round: [{ x: 0, y: 0, s: 0.155, asp: 0.88, sk: 0, tilt: 0, pupil: 'round', round: true }],
    irregular: [{ x: 0, y: 0, s: 0.2, asp: 0.66, sk: 0.4, tilt: -0.15, pupil: 'void', irregular: true }],
    slit: [{ x: 0, y: 0, s: 0.14, asp: 0.58, sk: 0.08, tilt: 0, pupil: 'slit', pale: true }],
    hollow: [{ x: 0, y: 0, s: 0.13, asp: 0.62, sk: 0.12, tilt: 0.05, pupil: 'void', hollow: true }],
    multi: [{ x: -0.13, y: -0.06, s: 0.075, asp: 0.55, sk: 0.2, tilt: -0.2, pupil: 'round' }, { x: 0.05, y: -0.12, s: 0.06, asp: 0.5, sk: -0.1, tilt: 0.1, pupil: 'slit' }, { x: -0.02, y: 0.09, s: 0.055, asp: 0.6, sk: 0.1, tilt: 0.3, pupil: 'round' }],
    // v12 · legends
    reptile: [{ x: 0, y: 0, s: 0.15, asp: 0.66, sk: 0.2, tilt: 0.06, pupil: 'slit', pale: true, brow: 1.3 }],
    giant: [{ x: 0, y: 0, s: 0.27, asp: 0.8, sk: 0, tilt: 0, pupil: 'bar', round: true }],
    ember: [{ x: -0.1, y: 0, s: 0.065, asp: 0.8, sk: 0, tilt: 0.1, ember: true }, { x: 0.1, y: 0, s: 0.065, asp: 0.8, sk: 0, tilt: -0.1, ember: true }],
  };
  const MOUTH = {
    triangle: { W: 0.3, H: 0.08, up: 9, lo: 8, t: 0.055, open: 0.55 },
    rows: { W: 0.32, H: 0.09, up: 12, lo: 11, t: 0.05, irregular: true, rows: 2, open: 0.6 },
    fangs: { W: 0.22, H: 0.06, up: 8, lo: 7, t: 0.03, fangs: 0.19, open: 0.4 },
    huge: { W: 0.56, H: 0.15, up: 17, lo: 15, t: 0.07, open: 0.65 },
    asym: { W: 0.32, H: 0.1, up: 11, lo: 9, t: 0.05, sk: 0.55, irregular: true, open: 0.55 },
    hidden: { W: 0.3, H: 0.08, up: 9, lo: 8, t: 0.05, flap: true, open: 0.5 },
    small: { W: 0.13, H: 0.075, up: 7, lo: 6, t: 0.04, open: 0.9, round: true },
  };
  const FUR = {
    thick: { n: 260, span: 0.75, len: [0.12, 0.22], patchR: 0.36 },
    long: { n: 150, span: 0.55, len: [0.45, 0.85], gravity: 0.75, tangle: 1 },
    patches: { n: 180, patches: 4, len: [0.06, 0.13], patchR: 0.12 },
    back: { n: 230, span: 1.25, len: [0.2, 0.36], lean: 0.6 },
    limb: { n: 220, len: [0.08, 0.16] },
    sparse: { n: 24, span: 1.3, len: [0.35, 0.7], thin: true },
    rough: { n: 220, span: 0.8, len: [0.15, 0.3], clumps: 14 },
    hanging: { n: 140, span: 0.6, len: [0.6, 1.05], gravity: 1.25, tangle: 0.15 },
    // v12 · legends
    veil: { n: 200, span: 0.78, len: [1.0, 1.65], gravity: 1.75, tangle: 0.06 },
    moss: { n: 340, patches: 6, len: [0.025, 0.07], patchR: 0.15, moss: true },
  };

  function buildHorns(c, f, a, out) {
    const k = f.scale * (0.3 + 0.7 * f.grow);
    for (const h of HORN[f.variant] || HORN.long) {
      const an = anchor(c, f, (h.da || 0) * (f.depth > 0.72 ? 0.55 : 0));
      if (f.depth <= 0.72 && h.da) { an.x += Math.cos(an.dir + Math.PI / 2) * h.da * 0.6 * k; an.y += Math.sin(an.dir + Math.PI / 2) * h.da * 0.6 * k; }
      const Lh = h.L * k * f.len, w = h.w * k;
      const ch = chain(an.x, an.y, an.dir + (h.da || 0) * 0.5, [[Lh * 0.12, w * 1.35, w, 0], [Lh * 0.88, w, w * 0.04, h.curl * f.side * (0.6 + 0.4 * f.len)]]);
      if (h.lumps) {
        const r = rng(f.seed + 5);
        const ph = r() * 6;
        ch.pts.forEach((p, i) => { const u = i / (ch.pts.length - 1); p.w *= 1 + 0.35 * Math.sin(u * 9 + ph) * (1 - u); });
        out.push({ k: 'blob', x: ch.pts[3].x + Math.cos(ch.pts[3].dir + 1.6) * w * 0.9, y: ch.pts[3].y + Math.sin(ch.pts[3].dir + 1.6) * w * 0.9, rx: w * 0.55, ry: w * 0.42, rot: ch.pts[3].dir, tone: 'flesh', seed: f.seed + 7, wob: 0.25 });
      }
      if (h.tines) {
        for (const [u, da, tl] of h.tines) {
          const p = ch.pts[Math.floor(u * (ch.pts.length - 1))];
          const t = chain(p.x, p.y, p.dir + da * f.side, [[tl * k * f.len, p.w * 0.85, p.w * 0.05, -da * 0.6 * f.side]]);
          out.push({ k: 'tube', pts: t.pts, tone: h.bark ? 'bark' : 'horn', rings: false, base: an.rim });
          if (h.twigs) {                                         // a smaller fork near the end of each tine
            const q = t.pts[Math.floor(t.pts.length * 0.6)];
            if (q) { const tw = chain(q.x, q.y, q.dir - da * 0.9 * f.side, [[tl * 0.45 * k * f.len, q.w * 0.8, q.w * 0.05, da * 0.4 * f.side]]); out.push({ k: 'tube', pts: tw.pts, tone: 'bark', rings: false }); }
          }
        }
      }
      if (h.twist) {
        ch.pts.forEach((p, i) => { const u = i / (ch.pts.length - 1); const o = Math.sin(u * Math.PI * 3.2) * w * 0.55 * (1 - u); p.x += Math.cos(p.dir + Math.PI / 2) * o; p.y += Math.sin(p.dir + Math.PI / 2) * o; });
      }
      out.push({ k: 'tube', pts: ch.pts, tone: h.bark ? 'bark' : 'horn', rings: h.bark ? false : h.twist ? 'twist' : 'rings', base: an.rim });
    }
  }

  function foot(out, x, y, dir, side, ft, k, f, a) {
    const fd = dir + side * (Math.PI / 2 - 0.25);
    const len = ft.len * k, h = ft.h * k;
    const cx = x + Math.cos(fd) * len * 0.32, cy = y + Math.sin(fd) * len * 0.32;
    out.push({ k: 'blob', x: cx, y: cy, rx: len * 0.55, ry: h, rot: fd, tone: ft.hoof ? 'dark' : 'skin', seed: f.seed, wob: 0.12 });
    const tipx = x + Math.cos(fd) * len * 0.78, tipy = y + Math.sin(fd) * len * 0.78;
    const r = rng(f.seed + 3);
    for (let i = 0; i < ft.toes; i++) {
      const o = (i / Math.max(1, ft.toes - 1) - 0.5) * h * 1.5;
      const tx = tipx + Math.cos(fd + Math.PI / 2) * o, ty = tipy + Math.sin(fd + Math.PI / 2) * o;
      const tr = h * (0.32 + r() * 0.12) * (ft.pads ? 0.8 : 1);
      out.push({ k: 'blob', x: tx, y: ty, rx: tr * 1.2, ry: tr, rot: fd, tone: 'skin', seed: f.seed + i, wob: 0.1 });
      if (ft.claws) out.push({ k: 'claw', x: tx + Math.cos(fd) * tr, y: ty + Math.sin(fd) * tr, dir: fd + (r() - 0.5) * 0.3, len: ft.claws * k, w: tr * 0.55, curve: side * 1.4 });
    }
    if (ft.claw) out.push({ k: 'claw', x, y, dir, len: ft.claw * k, w: h * 1.1, curve: side * 0.8 });
  }

  function buildLeg(c, f, a, out) {
    const v = LEG[f.variant] || LEG.muscular;
    const k = f.scale * (0.3 + 0.7 * f.grow);
    const an = anchor(c, f);
    const segs = v.segs.map((s, i) => [s[0] * k * (i === 0 ? 1 : f.len), s[1] * k, s[2] * k, s[3] * f.side + (i === 1 ? a.knee : a.bend * 0.6), (s[4] || 0) * k]);
    segs[0][3] += a.bend * 0.4;
    const ch = chain(an.x, an.y, an.dir, segs);
    out.push({ k: 'tube', pts: ch.pts, tone: 'skin', base: an.rim, joints: true });
    foot(out, ch.x, ch.y, ch.dir, f.side, v.foot, k, f, a);
    if (v.fur) {
      out.push({ k: 'strands', list: furAlong(ch.pts, f.seed, v.fur * k, 7, a.sway), dark: true });
      const fd = ch.dir + f.side * (Math.PI / 2 - 0.25);
      out.push({ k: 'strands', list: furOverFoot(ch.x, ch.y, fd, v.foot.len * k, v.foot.h * k, f.seed, a.sway), dark: true });
    }
  }

  function buildArm(c, f, a, out) {
    const v = ARM[f.variant] || ARM.thin;
    const k = f.scale * (0.3 + 0.7 * f.grow);
    const an = anchor(c, f);
    const segs = v.segs.map((s, i) => [s[0] * k * (i === 0 ? 1 : f.len), s[1] * k, s[2] * k, s[3] * f.side + (i === 1 ? a.knee : a.bend * 0.6), 0]);
    const ch = chain(an.x, an.y, an.dir, segs);
    out.push({ k: 'tube', pts: ch.pts, tone: 'skin', base: an.rim, joints: true });
    const H = v.hand, r = rng(f.seed + 11);
    const pcx = ch.x + Math.cos(ch.dir) * H.palm * k * 0.7, pcy = ch.y + Math.sin(ch.dir) * H.palm * k * 0.7;
    out.push({ k: 'blob', x: pcx, y: pcy, rx: H.palm * k, ry: H.palm * k * 0.78, rot: ch.dir, tone: 'skin', seed: f.seed + 5, wob: 0.12 });
    for (let i = 0; i < H.n; i++) {
      let fa = ch.dir + (i / Math.max(1, H.n - 1) - 0.5) * H.spread;
      let fl = H.flen;
      if (H.irregular) { fa += (r() - 0.5) * 0.5; fl *= 0.55 + r() * 0.9; }
      if (i === 0 && !H.irregular) fl *= 0.7;                       // thumb-ish
      const bx = pcx + Math.cos(fa) * H.palm * k * 0.82, by = pcy + Math.sin(fa) * H.palm * k * 0.62;
      const joints = H.joints || 2, curl = (0.25 + a.curl * 0.2) * f.side;
      const fsegs = [];
      for (let j = 0; j < joints; j++) fsegs.push([fl * k / joints, H.fw * k * (1 - j * 0.18), H.fw * k * (0.85 - j * 0.18), curl * (j + 1) * 0.6]);
      const fc = chain(bx, by, fa, fsegs);
      out.push({ k: 'tube', pts: fc.pts, tone: 'skin', thin: true });
      if (H.claws) out.push({ k: 'claw', x: fc.x, y: fc.y, dir: fc.dir, len: H.claws * k, w: H.fw * k * 0.9, curve: f.side * 2.2 });
      if (H.nails) out.push({ k: 'nail', x: fc.x - Math.cos(fc.dir) * H.fw * k * 0.6, y: fc.y - Math.sin(fc.dir) * H.fw * k * 0.6, dir: fc.dir, len: H.fw * k * 2.6, w: H.fw * k * 0.85 });
    }
  }

  function buildTalons(c, f, a, out) {
    const k = f.scale * (0.3 + 0.7 * f.grow);
    [[-0.24, 0.4], [0, 0.56], [0.24, 0.42]].forEach(([da, len], i) => {
      const an = anchor(c, f, da * (f.depth > 0.72 ? 1 : 0));
      if (f.depth <= 0.72) { an.x += Math.cos(an.dir + Math.PI / 2) * da * 0.5 * k; an.y += Math.sin(an.dir + Math.PI / 2) * da * 0.5 * k; }
      out.push({ k: 'blob', x: an.x + Math.cos(an.dir) * 0.04 * k, y: an.y + Math.sin(an.dir) * 0.04 * k, rx: 0.1 * k, ry: 0.075 * k, rot: an.dir, tone: 'skin', seed: f.seed + i, wob: 0.15 });
      out.push({ k: 'claw', x: an.x + Math.cos(an.dir) * 0.08 * k, y: an.y + Math.sin(an.dir) * 0.08 * k, dir: an.dir + da * 0.6, len: len * k * f.len, w: 0.075 * k, curve: f.side * 1.5 + a.bend });
    });
  }

  function buildSpikes(c, f, a, out) {
    const k = f.scale * (0.3 + 0.7 * f.grow);
    const r = rng(f.seed);
    for (let i = 0; i < 6; i++) {
      const da = (i / 5 - 0.5) * 0.9;
      const an = anchor(c, f, da * (f.depth > 0.72 ? 1 : 0));
      if (f.depth <= 0.72) { an.x += Math.cos(an.dir + Math.PI / 2) * da * 0.6 * k; an.y += Math.sin(an.dir + Math.PI / 2) * da * 0.6 * k; }
      const Ls = (0.22 + r() * 0.24) * k * f.len, w = (0.06 + r() * 0.03) * k;
      const ch = chain(an.x, an.y, an.dir + da * 0.3, [[Ls, w, w * 0.03, (r() - 0.5) * 0.4]]);
      out.push({ k: 'tube', pts: ch.pts, tone: 'horn', rings: false, base: an.rim });
    }
  }

  function buildTail(c, f, a, out) {
    const k = f.scale * (0.3 + 0.7 * f.grow);
    const an = anchor(c, f);
    const s = f.side, b = a.bend;
    if (f.variant === 'curl') {                       // v12: a long tail that curls back on itself, no tuft
      const ch = chain(an.x, an.y, an.dir, [[0.5 * k, 0.17 * k, 0.13 * k, s * 0.35 + b * 0.3], [0.6 * k * f.len, 0.13 * k, 0.075 * k, s * 1.0 + b * 0.6], [0.55 * k * f.len, 0.075 * k, 0.008 * k, s * 2.6 + b + (a.curl || 0) * 0.6]]);
      out.push({ k: 'tube', pts: ch.pts, tone: 'skin', base: an.rim, rings: 'soft' });
      return;
    }
    const ch = chain(an.x, an.y, an.dir, [[0.5 * k, 0.17 * k, 0.12 * k, s * 0.5 + b * 0.4], [0.5 * k * f.len, 0.12 * k, 0.07 * k, s * 0.8 + b * 0.7], [0.42 * k * f.len, 0.07 * k, 0.02 * k, s * 1.1 + b]]);
    out.push({ k: 'tube', pts: ch.pts, tone: 'skin', base: an.rim, rings: 'soft' });
    const tuft = [], r = rng(f.seed + 9);
    for (let i = 0; i < 26; i++) {
      const d = ch.dir + (r() - 0.5) * 1.1, l = (0.1 + r() * 0.14) * k;
      const x0 = ch.x - Math.cos(ch.dir) * r() * 0.08 * k, y0 = ch.y - Math.sin(ch.dir) * r() * 0.08 * k;
      tuft.push([x0, y0, x0 + Math.cos(d) * l * 0.5 + a.sway * l, y0 + Math.sin(d) * l * 0.5, x0 + Math.cos(d + s * 0.4) * l, y0 + Math.sin(d + s * 0.4) * l]);
    }
    out.push({ k: 'strands', list: tuft, dark: true });
  }

  function buildProtrusion(c, f, a, out) {
    const k = f.scale * (0.3 + 0.7 * f.grow);
    const an = anchor(c, f);
    [[0, 0.17, 0.05], [0.13, 0.11, -0.12], [-0.12, 0.085, 0.1]].forEach(([o, s, lat], i) => {
      const x = an.x + Math.cos(an.dir) * (s * 0.55 + o * 0.2) * k + Math.cos(an.dir + Math.PI / 2) * (o + lat) * k;
      const y = an.y + Math.sin(an.dir) * (s * 0.55 + o * 0.2) * k + Math.sin(an.dir + Math.PI / 2) * (o + lat) * k;
      out.push({ k: 'blob', x, y, rx: s * k * f.len, ry: s * k * 0.85, rot: an.dir, tone: 'flesh', seed: f.seed + i, wob: 0.18, veins: true });
    });
  }

  /* claws: attach to the end of a chosen limb when there is one, else grow
     from the body. Each "+" adds one set. */
  const CLAWSETS = {
    curved: { n: 4, len: 0.32, w: 0.045, curve: 1.9, spread: 0.95 },
    nails: { n: 5, len: 0.11, w: 0.034, curve: 0.5, spread: 1.15, nails: true },
    talons: { n: 3, len: 0.42, w: 0.095, curve: 2.5, spread: 0.75 },
    fingers: { n: 4, len: 0.15, w: 0.03, curve: 1.6, spread: 1.0, fingers: 0.46 },
    shards: { n: 5, len: 0.3, w: 0.07, curve: 0.2, spread: 1.5, shards: true },
  };
  function limbTip(rig) {
    // the hand or foot if it has one, otherwise the end of the limb
    const tubes = rig.filter((p) => p.k === 'tube');
    const blob = rig.find((p) => p.k === 'blob');
    const tube = tubes[0];
    if (!tube) return null;
    const end = tube.pts[tube.pts.length - 1];
    if (blob) return { x: blob.x + Math.cos(blob.rot) * blob.rx * 0.8, y: blob.y + Math.sin(blob.rot) * blob.rx * 0.8, dir: blob.rot, w: Math.max(blob.ry, 0.03) };
    return { x: end.x, y: end.y, dir: end.dir, w: Math.max(end.w, 0.02) };
  }
  function buildClaws(c, f, a, out, rigs) {
    const v = CLAWSETS[f.variant] || CLAWSETS.curved;
    let k = f.scale * (0.3 + 0.7 * f.grow);
    let base = null;
    const tgt = f.target && c.features.find((g) => g.id === f.target);
    if (tgt && rigs.has(tgt.id)) {
      base = limbTip(rigs.get(tgt.id));
      if (base) k *= Math.max(0.6, Math.sqrt(tgt.scale)) * 0.85;
    }
    let rootBlob = false;
    if (!base) { const an = anchor(c, f); base = { x: an.x, y: an.y, dir: an.dir, w: 0.09 * k }; rootBlob = an.rim; }
    const r = rng(f.seed);
    const contract = (a.curl || 0) * 0.6;                     // claws close a little when animated
    if (rootBlob) out.push({ k: 'blob', x: base.x + Math.cos(base.dir) * 0.05 * k, y: base.y + Math.sin(base.dir) * 0.05 * k, rx: 0.13 * k, ry: 0.1 * k, rot: base.dir, tone: 'skin', seed: f.seed + 1, wob: 0.15 });
    for (let i = 0; i < v.n; i++) {
      const u = v.n > 1 ? i / (v.n - 1) - 0.5 : 0;
      let d = base.dir + f.rot + u * v.spread * (1 - contract * 0.4);
      const off = u * base.w * 1.6;
      let x = base.x + Math.cos(base.dir + Math.PI / 2) * off, y = base.y + Math.sin(base.dir + Math.PI / 2) * off;
      if (v.fingers) {
        const fc = chain(x, y, d, [[v.fingers * k * f.len * 0.5, v.w * k, v.w * k * 0.85, f.side * (0.25 + contract)], [v.fingers * k * f.len * 0.5, v.w * k * 0.85, v.w * k * 0.7, f.side * (0.35 + contract)]]);
        out.push({ k: 'tube', pts: fc.pts, tone: 'skin', thin: true });
        x = fc.x; y = fc.y; d = fc.dir;
      }
      const len = v.len * k * f.len * (v.shards ? 0.5 + r() : 0.9 + r() * 0.2);
      if (v.shards) { const ch = chain(x, y, d + (r() - 0.5) * 0.6, [[len, v.w * k * (0.6 + r() * 0.6), v.w * k * 0.03, (r() - 0.5) * 0.5]]); out.push({ k: 'tube', pts: ch.pts, tone: 'horn', base: false }); continue; }
      out.push({ k: 'claw', x, y, dir: d, len, w: v.w * k, curve: f.side * (v.curve + contract * 2) });
      if (v.nails) out.push({ k: 'nail', x: x - Math.cos(d) * v.w * k * 0.4, y: y - Math.sin(d) * v.w * k * 0.4, dir: d, len: v.w * k * 2.4, w: v.w * k * 0.8 });
    }
  }

  function furAlong(pts, seed, len, per, sway) {
    const r = rng(seed + 77), list = [];
    for (let i = 1; i < pts.length; i++) {
      const p = pts[i];
      for (let j = 0; j < per; j++) {
        const s = r() < 0.5 ? -1 : 1;
        const nd = p.dir + s * Math.PI / 2;
        const x0 = p.x + Math.cos(nd) * p.w * (0.6 + r() * 0.4), y0 = p.y + Math.sin(nd) * p.w * (0.6 + r() * 0.4);
        const l = len * (0.6 + r() * 0.7);
        const d = nd + (r() - 0.5) * 0.9 + 0.35 * s;
        const ex = x0 + Math.cos(d) * l + sway * l * 0.6, ey = y0 + Math.sin(d) * l + l * 0.35;
        list.push([x0, y0, (x0 + ex) / 2 + Math.cos(d + 0.8) * l * 0.15, (y0 + ey) / 2 + Math.sin(d + 0.8) * l * 0.15, ex, ey]);
      }
    }
    return list;
  }
  function furOverFoot(x, y, fd, len, h, seed, sway) {
    const r = rng(seed + 31), list = [];
    for (let i = 0; i < 50; i++) {
      const u = r() * 0.8;
      const x0 = x + Math.cos(fd) * len * u + Math.cos(fd - Math.PI / 2) * h * (0.2 + r() * 0.6);
      const y0 = y + Math.sin(fd) * len * u + Math.sin(fd - Math.PI / 2) * h * (0.2 + r() * 0.6);
      const d = fd - Math.PI / 2 + (r() - 0.5) * 1.2, l = h * (0.6 + r() * 0.7);
      const ex = x0 + Math.cos(d) * l + sway * l, ey = y0 + Math.sin(d) * l;
      list.push([x0, y0, (x0 + ex) / 2, (y0 + ey) / 2 - l * 0.1, ex, ey]);
    }
    return list;
  }

  const furCache = new Map();
  function furParams(f) {
    const key = f.id + f.variant;
    if (furCache.has(key)) return furCache.get(key);
    const v = FUR[f.variant] || FUR.thick, r = rng(f.seed);
    const list = [];
    const centers = [];
    if (v.patches) for (let i = 0; i < v.patches; i++) centers.push([(r() - 0.5) * 0.7, (r() - 0.5) * 0.6, 0.6 + r() * 0.6]);
    const clumps = [];
    if (v.clumps) for (let i = 0; i < v.clumps; i++) clumps.push({ t: r() * 2 - 1, cu: (r() - 0.5) * 1.4, l: 0.7 + r() * 0.6 });
    for (let i = 0; i < v.n; i++) {
      const s = { t: r() * 2 - 1, q: r(), dj: r(), len: lerp(v.len[0], v.len[1], Math.pow(r(), 1.3)), cu: (r() - 0.5), ph: r() * TAU, ci: centers.length ? i % centers.length : 0, a: r() * TAU, rr: Math.sqrt(r()) };
      if (clumps.length) { const cl = clumps[i % clumps.length]; s.t = clamp(cl.t + (r() - 0.5) * 0.1, -1, 1); s.cu = cl.cu + (r() - 0.5) * 0.25; s.len *= cl.l; }
      list.push(s);
    }
    const o = { v, list, centers };
    furCache.set(key, o);
    return o;
  }
  function buildFur(c, f, a, out, rigs) {
    const { v, list, centers } = furParams(f);
    const k = f.scale * (0.3 + 0.7 * f.grow);
    const strands = [];
    const sway = a.sway || 0;
    if (f.variant === 'limb') {
      const tgt = c.features.find((g) => g.id === f.target);
      const tr = tgt && rigs.get(tgt.id);
      const tube = tr && tr.find((p) => p.k === 'tube');
      if (tube) {
        const pts = tube.pts;
        for (const s of list) {
          const p = pts[Math.min(pts.length - 1, Math.floor(s.q * pts.length))];
          const side = s.t < 0 ? -1 : 1, nd = p.dir + side * Math.PI / 2;
          const x0 = p.x + Math.cos(nd) * p.w * 0.8, y0 = p.y + Math.sin(nd) * p.w * 0.8;
          const l = s.len * k, d = nd + s.cu * 0.9 + side * 0.4;
          const ex = x0 + Math.cos(d) * l + sway * l, ey = y0 + Math.sin(d) * l + l * 0.3;
          strands.push([x0, y0, (x0 + ex) / 2 + s.cu * l * 0.3, (y0 + ey) / 2, ex, ey]);
        }
        out.push({ k: 'strands', list: strands, dark: true, density: 1 });
        return;
      }
    }
    const rimMode = isRim(f);
    if (rimMode) {
      for (const s of list) {
        const ang = f.angle + s.t * v.span * Math.sqrt(k);
        const rr = c.radiusAt(ang) * (0.9 + s.dj * 0.12);
        const x0 = Math.cos(ang) * rr, y0 = Math.sin(ang) * rr;
        const nd = c.normalAngle(ang) + f.rot + s.cu * 0.6 + (v.lean ? v.lean * Math.sign(s.t) * 0.5 : 0);
        const l = s.len * k * f.len;
        let ex = x0 + Math.cos(nd) * l, ey = y0 + Math.sin(nd) * l;
        if (v.gravity) { ey += l * v.gravity; ex += Math.sin(s.ph) * l * 0.25 * v.tangle; }
        ex += sway * l * Math.cos(nd + Math.PI / 2); ey += sway * l * Math.sin(nd + Math.PI / 2);
        const cx = (x0 + ex) / 2 + Math.cos(nd + Math.PI / 2) * s.cu * l * (v.tangle ? 0.7 : 0.25);
        const cy = (y0 + ey) / 2 + Math.sin(nd + Math.PI / 2) * s.cu * l * (v.tangle ? 0.7 : 0.25) - (v.gravity ? l * 0.2 : 0);
        strands.push([x0, y0, cx, cy, ex, ey]);
      }
    } else {
      const ce = anchor(c, f);
      for (const s of list) {
        const C = centers.length ? centers[s.ci] : [0, 0, 1];
        const R = (v.patchR || 0.3) * k * C[2];
        const x0 = ce.x + C[0] * k * (centers.length ? 1 : 0) + Math.cos(s.a) * s.rr * R;
        const y0 = ce.y + C[1] * k * (centers.length ? 1 : 0) + Math.sin(s.a) * s.rr * R;
        const d = s.a * 0.35 + Math.PI / 2 + f.rot + s.cu * 0.8;        // mostly downward, combed
        const l = s.len * k * f.len * (1 - s.rr * 0.35);
        const ex = x0 + Math.cos(d) * l + sway * l, ey = y0 + Math.sin(d) * l;
        strands.push([x0, y0, (x0 + ex) / 2 + s.cu * l * 0.3, (y0 + ey) / 2, ex, ey]);
      }
    }
    out.push({ k: 'strands', list: strands, dark: true, thin: !!v.thin, density: list.length });
  }

  function buildEyes(c, f, a, out) {
    const ce = anchor(c, f);
    const k = f.scale * (0.3 + 0.7 * f.grow);
    const cr = Math.cos(f.rot), sr = Math.sin(f.rot);
    for (const e of EYES[f.variant] || EYES.single) {
      const x = ce.x + (e.x * cr - e.y * sr) * k, y = ce.y + (e.x * sr + e.y * cr) * k;
      out.push({ k: 'eye', x, y, s: e.s * k, asp: e.asp, sk: e.sk, tilt: e.tilt + f.rot, pupil: e.pupil, red: !!e.red, brow: e.brow || 0, irregular: !!e.irregular, pale: !!e.pale, hollow: !!e.hollow, round: !!e.round, ember: !!e.ember, fid: f.id, seed: f.seed });
    }
  }
  function buildMouth(c, f, a, out) {
    const ce = anchor(c, f);
    const k = f.scale * (0.3 + 0.7 * f.grow);
    const m = MOUTH[f.variant] || MOUTH.triangle;
    out.push({ k: 'mouth', x: ce.x, y: ce.y, rot: f.rot, W: m.W * k * f.len, H: m.H * k, m, open: clamp(m.open + (a.jaw || 0), 0.1, 1.2), seed: f.seed, ks: k });
  }
  function buildTendril(c, f, a, out) {
    const sp = c.tendrilSpine(f, a, a.t || 0);
    out.push({ k: 'tube', pts: sp, tone: 'skin', base: true, rings: 'soft', suckers: f.suckers });
  }
  function buildTexture(c, f, a, out) {
    const p = c.featurePos(f);
    out.push({ k: 'texture', x: p.x, y: p.y, r: f.radius * f.scale, f });
  }


  /* ---------------- v12 · forms for the legends ---------------- */
  // Nessie: a long neck that ends in a small reptilian head
  function buildNeck(c, f, a, out) {
    const k = f.scale * (0.3 + 0.7 * f.grow), an = anchor(c, f), s = f.side;
    const ch = chain(an.x, an.y, an.dir, [[0.42 * k, 0.17 * k, 0.14 * k, 0.45 * s + a.bend * 0.4], [0.58 * k * f.len, 0.14 * k, 0.11 * k, -0.75 * s + a.bend * 0.5], [0.36 * k * f.len, 0.11 * k, 0.1 * k, -0.85 * s + (a.knee || 0)]]);
    out.push({ k: 'tube', pts: ch.pts, tone: 'skin', base: an.rim, rings: 'soft' });
    const d = ch.dir, hx = ch.x + Math.cos(d) * 0.1 * k, hy = ch.y + Math.sin(d) * 0.1 * k;
    out.push({ k: 'blob', x: hx, y: hy, rx: 0.25 * k, ry: 0.14 * k, rot: d, tone: 'skin', seed: f.seed + 2, wob: 0.06 });
    out.push({ k: 'blob', x: hx + Math.cos(d) * 0.22 * k, y: hy + Math.sin(d) * 0.22 * k, rx: 0.15 * k, ry: 0.08 * k, rot: d + 0.05 * s, tone: 'skin', seed: f.seed + 3, wob: 0.05 });
    const up = d - (Math.PI / 2) * s;                    // the side of the head turned up
    out.push({ k: 'eye', x: hx + Math.cos(d) * 0.02 * k + Math.cos(up) * 0.045 * k, y: hy + Math.sin(d) * 0.02 * k + Math.sin(up) * 0.045 * k, s: 0.045 * k, asp: 0.7, sk: 0.1, tilt: d, pupil: 'slit', pale: true, brow: 0.6, fid: f.id, seed: f.seed });
    // the line of the mouth along the snout
    const m0x = hx + Math.cos(d) * 0.04 * k - Math.cos(up) * 0.03 * k, m0y = hy + Math.sin(d) * 0.04 * k - Math.sin(up) * 0.03 * k;
    out.push({ k: 'strands', list: [[m0x, m0y, m0x + Math.cos(d) * 0.13 * k, m0y + Math.sin(d) * 0.13 * k, m0x + Math.cos(d) * 0.26 * k - Math.cos(up) * 0.01 * k, m0y + Math.sin(d) * 0.26 * k - Math.sin(up) * 0.01 * k]], dark: true });
  }

  // a fin: a fan of rays with a scalloped membrane between them
  function buildFin(c, f, a, out) {
    const k = f.scale * (0.3 + 0.7 * f.grow), an = anchor(c, f), s = f.side;
    const sweep = 0.55 * s + (a.bend || 0) * 0.35;
    const side = an.dir + Math.PI / 2;
    const base0 = { x: an.x - Math.cos(side) * 0.17 * k, y: an.y - Math.sin(side) * 0.17 * k };
    const base1 = { x: an.x + Math.cos(side) * 0.17 * k, y: an.y + Math.sin(side) * 0.17 * k };
    const n = 6, tips = [], ribs = [];
    for (let i = 0; i < n; i++) {
      const u = i / (n - 1);
      const bx = lerp(base0.x, base1.x, u), by = lerp(base0.y, base1.y, u);
      const L = (0.62 - 0.32 * Math.abs(u - 0.3)) * k * f.len;
      const d = an.dir + (u - 0.5) * 0.9 + sweep;
      const tx = bx + Math.cos(d) * L, ty = by + Math.sin(d) * L;
      tips.push([tx, ty]); ribs.push([bx, by, tx, ty]);
    }
    const poly = [[base0.x, base0.y]];
    for (let i = 0; i < n; i++) {
      poly.push(tips[i]);
      if (i < n - 1) { const mx = (tips[i][0] + tips[i + 1][0]) / 2, my = (tips[i][1] + tips[i + 1][1]) / 2; poly.push([lerp(mx, an.x, 0.16), lerp(my, an.y, 0.16)]); }
    }
    poly.push([base1.x, base1.y]);
    out.push({ k: 'membrane', pts: poly, ribs, tone: 'fin' });
  }

  // Mothman: a torn moth wing — a bony leading edge, ribs fanning to a scalloped trailing edge, a few holes
  function buildWing(c, f, a, out) {
    const k = 1.45 * f.scale * (0.3 + 0.7 * f.grow), an = anchor(c, f);
    const flap = (a.bend || 0) * 0.45;
    const dir = an.dir + flap;
    // the trailing edge falls toward the ground on whichever side that is
    const s = Math.sin(dir + 0.8) > Math.sin(dir - 0.8) ? 1 : -1;
    const lead = chain(an.x, an.y, dir - 0.55 * s, [[0.5 * k, 0.05 * k, 0.04 * k, -0.35 * s], [0.62 * k * f.len, 0.04 * k, 0.014 * k, 0.5 * s]]);
    const T = lead.pts[lead.pts.length - 1];
    const n = 5, trail = [], ribs = [];
    const r = rng(f.seed + 13);
    for (let i = 0; i < n; i++) {
      const u = (i + 1) / (n + 0.4);
      const d = dir - 0.55 * s + s * (0.35 + u * 1.45);
      const L = (1.25 - u * 0.62) * k * f.len;
      trail.push([an.x + Math.cos(d) * L, an.y + Math.sin(d) * L]);
    }
    const poly = [];
    lead.pts.forEach((q, i) => { if (i % 2 === 0) poly.push([q.x, q.y]); });
    poly.push([T.x, T.y]);
    let prev = [T.x, T.y];
    for (const tp of trail) {
      for (let j = 1; j <= 3; j++) {                   // a torn, scalloped edge between ribs
        const u = j / 4, inw = 0.1 + r() * 0.12;
        const mx = lerp(prev[0], tp[0], u), my = lerp(prev[1], tp[1], u);
        poly.push([lerp(mx, an.x, inw * Math.sin(u * Math.PI)), lerp(my, an.y, inw * Math.sin(u * Math.PI))]);
      }
      poly.push(tp); prev = tp;
    }
    const back = dir - 0.55 * s + s * 2.05;
    poly.push([an.x + Math.cos(back) * 0.22 * k, an.y + Math.sin(back) * 0.22 * k]);
    const rootP = lead.pts[Math.floor(lead.pts.length * 0.25)];
    for (const tp of trail) ribs.push([rootP.x, rootP.y, tp[0], tp[1]]);
    ribs.push([rootP.x, rootP.y, T.x, T.y]);
    const holes = [];
    for (let i = 0; i < 3; i++) {
      const tp = trail[1 + (i % (n - 1))], u = 0.45 + r() * 0.35;
      holes.push([lerp(an.x, tp[0], u) + (r() - 0.5) * 0.08 * k, lerp(an.y, tp[1], u) + (r() - 0.5) * 0.08 * k, (0.025 + r() * 0.035) * k]);
    }
    out.push({ k: 'membrane', pts: poly, ribs, holes, tone: 'wing' });
    out.push({ k: 'tube', pts: lead.pts, tone: 'skin', base: an.rim, joints: true });
  }

  // Leshy: gnarled roots that fork as they reach outward
  function buildRoots(c, f, a, out) {
    const k = f.scale * (0.3 + 0.7 * f.grow), an = anchor(c, f), r = rng(f.seed + 21);
    for (let i = 0; i < 4; i++) {
      const d0 = an.dir + (i - 1.5) * 0.34 + (a.bend || 0) * 0.18;
      const L = (0.55 + r() * 0.35) * k * f.len, w = (0.075 - i * 0.008) * k;
      const ch = chain(an.x, an.y, d0, [[L * 0.4, w, w * 0.7, (r() - 0.5) * 0.9], [L * 0.35, w * 0.7, w * 0.35, (r() - 0.5) * 1.1], [L * 0.25, w * 0.35, w * 0.04, (r() - 0.5) * 1.2]]);
      out.push({ k: 'tube', pts: ch.pts, tone: 'bark', base: an.rim });
      const q = ch.pts[Math.floor(ch.pts.length * (0.45 + r() * 0.2))];
      const fk = chain(q.x, q.y, q.dir + (r() < 0.5 ? -1 : 1) * (0.5 + r() * 0.4), [[L * 0.3, q.w * 0.7, q.w * 0.05, (r() - 0.5) * 1.2]]);
      out.push({ k: 'tube', pts: fk.pts, tone: 'bark' });
    }
  }

  // Mothman: a pair of feathered antennae
  function buildAntenna(c, f, a, out) {
    const k = f.scale * (0.3 + 0.7 * f.grow), an = anchor(c, f);
    for (const sd of [-1, 1]) {
      const d0 = an.dir + sd * 0.32 + (a.bend || 0) * 0.25;
      const ch = chain(an.x + Math.cos(an.dir + Math.PI / 2) * sd * 0.05 * k, an.y + Math.sin(an.dir + Math.PI / 2) * sd * 0.05 * k, d0, [[0.22 * k, 0.022 * k, 0.017 * k, 0.25 * sd], [0.5 * k * f.len, 0.017 * k, 0.006 * k, 0.55 * sd]]);
      out.push({ k: 'tube', pts: ch.pts, tone: 'dark', base: an.rim, thin: true });
      const barbs = [];
      const pts = ch.pts;
      for (let i = Math.floor(pts.length * 0.22); i < pts.length; i++) {
        const q = pts[i], u = i / (pts.length - 1), l = 0.14 * k * (1.1 - u * 0.75);
        for (const side of [-1, 1]) {
          const d = q.dir + side * 1.05 + 0.25 * sd;
          const ex = q.x + Math.cos(d) * l, ey = q.y + Math.sin(d) * l;
          barbs.push([q.x, q.y, (q.x + ex) / 2 + Math.cos(q.dir) * l * 0.15, (q.y + ey) / 2 + Math.sin(q.dir) * l * 0.15, ex, ey]);
        }
      }
      out.push({ k: 'strands', list: barbs, dark: true, thin: true });
    }
  }

  // Leshy: a cluster of serrated leaves
  function buildLeaves(c, f, a, out) {
    const k = f.scale * (0.3 + 0.7 * f.grow), an = anchor(c, f), r = rng(f.seed + 41);
    const n = 8, sway = (a.sway || 0) * 0.5;
    for (let i = 0; i < n; i++) {
      const d = an.dir + (i / (n - 1) - 0.5) * 2.6 + (r() - 0.5) * 0.3 + sway * (0.5 + i / n);
      const L = (0.26 + r() * 0.14) * k * f.len, W = L * (0.32 + r() * 0.08);
      const bx = an.x + Math.cos(d) * 0.03 * k, by = an.y + Math.sin(d) * 0.03 * k;
      const poly = [];
      const m = 14;
      for (let j = 0; j <= m; j++) {                    // one side out to the tip, with small teeth
        const u = j / m, w = W * Math.sin(Math.PI * Math.pow(u, 0.8)) * (j % 2 ? 1.12 : 0.9);
        poly.push([bx + Math.cos(d) * L * u + Math.cos(d + Math.PI / 2) * w, by + Math.sin(d) * L * u + Math.sin(d + Math.PI / 2) * w]);
      }
      for (let j = m - 1; j >= 1; j--) {
        const u = j / m, w = W * Math.sin(Math.PI * Math.pow(u, 0.8)) * (j % 2 ? 1.12 : 0.9);
        poly.push([bx + Math.cos(d) * L * u - Math.cos(d + Math.PI / 2) * w, by + Math.sin(d) * L * u - Math.sin(d + Math.PI / 2) * w]);
      }
      const ribs = [[bx, by, bx + Math.cos(d) * L * 0.95, by + Math.sin(d) * L * 0.95]];
      for (const u of [0.35, 0.6]) {
        const px = bx + Math.cos(d) * L * u, py = by + Math.sin(d) * L * u;
        for (const sd of [-1, 1]) ribs.push([px, py, px + Math.cos(d + sd * 0.7) * W * 0.9, py + Math.sin(d + sd * 0.7) * W * 0.9]);
      }
      out.push({ k: 'membrane', pts: poly, ribs, tone: 'leaf' });
    }
  }

  // Yuki-onna: pale fabric that flows and hangs from where it is attached
  function buildDrape(c, f, a, out) {
    const k = f.scale * (0.3 + 0.7 * f.grow), an = anchor(c, f), t = a.t || 0, sway = a.sway || 0;
    for (let i = 0; i < 4; i++) {
      const off = (i - 1.5) * 0.11 * k;
      const sx = an.x + Math.cos(an.dir + Math.PI / 2) * off, sy = an.y + Math.sin(an.dir + Math.PI / 2) * off;
      const L = (1.05 + i * 0.13 + ((f.seed >> i) % 7) * 0.03) * k * f.len;
      const left = [], right = [], ribs = [];
      const m = 16;
      let px = sx, py = sy;
      for (let j = 0; j <= m; j++) {
        const u = j / m;
        // falls mostly down, carried a little along the outward direction, waving in the air
        const dx = Math.cos(an.dir) * 0.25 * u + Math.sin(u * 3.1 + t * 0.9 + i * 1.7) * 0.13 * u + sway * 0.25 * u;
        const x = sx + dx * k * f.len, y = sy + u * L;
        const nx = x - px, ny = y - py, l = Math.hypot(nx, ny) || 1;
        const w = (0.05 + u * 0.09) * k * (1 + 0.15 * Math.sin(u * 5 + t * 1.3 + i));
        left.push([x - (ny / l) * w, y + (nx / l) * w]); right.push([x + (ny / l) * w, y - (nx / l) * w]);
        if (j % 4 === 2) ribs.push([x, y, x + Math.sin(u * 4 + t + i) * 0.02 * k, y + L / m * 3]);
        px = x; py = y;
      }
      out.push({ k: 'membrane', pts: left.concat(right.reverse()), ribs, tone: 'fabric' });
    }
  }

  // Yuki-onna: a pale, ghostly form trailing away from the body
  function buildWraith(c, f, a, out) {
    const k = f.scale * (0.3 + 0.7 * f.grow), an = anchor(c, f), t = a.t || 0, s = f.side;
    const d0 = an.dir + 0.5 * s;
    const m = 20, left = [], right = [], wisps = [];
    let x = an.x, y = an.y, d = d0;
    const L = 1.7 * k * f.len;
    for (let j = 0; j <= m; j++) {
      const u = j / m;
      const w = 0.42 * k * Math.pow(1 - u, 0.8) * (1 + 0.18 * Math.sin(u * 7 - t * 1.4));
      left.push([x + Math.cos(d + Math.PI / 2) * w, y + Math.sin(d + Math.PI / 2) * w]);
      right.push([x - Math.cos(d + Math.PI / 2) * w, y - Math.sin(d + Math.PI / 2) * w]);
      if (j % 3 === 1) wisps.push([x, y, x + Math.cos(d + 1) * w * 0.5, y + Math.sin(d + 1) * w * 0.5, x + Math.cos(d) * L / m * 2, y + Math.sin(d) * L / m * 2]);
      d += (0.55 * s + Math.sin(t * 0.7 + u * 4) * 0.5 + (a.sway || 0)) / m;
      x += Math.cos(d) * L / m; y += Math.sin(d) * L / m;
    }
    out.push({ k: 'membrane', pts: left.concat(right.reverse()), tone: 'ghost' });
    out.push({ k: 'strands', list: wisps, thin: true, light: true });
  }

  // Will-o'-the-wisp: tongues of cold flame that always rise
  function buildFlame(c, f, a, out) {
    const k = f.scale * (0.3 + 0.7 * f.grow), an = anchor(c, f), t = a.t || 0;
    for (let i = 0; i < 3; i++) {
      const fl = 1 + 0.16 * Math.sin(t * 6.3 + i * 2.1 + f.seed) + 0.08 * Math.sin(t * 11.7 + i);
      out.push({ k: 'glow', flame: true, x: an.x + (i - 1) * 0.06 * k, y: an.y, dir: -Math.PI / 2 + (i - 1) * 0.28 + Math.sin(t * 1.7 + i) * 0.12 + (a.sway || 0) * 0.4, h: (0.42 - Math.abs(i - 1) * 0.12) * k * f.len * fl, w: 0.085 * k, r: 0.3 * k });
    }
  }

  // Will-o'-the-wisp: a few lights floating near the body
  function buildLights(c, f, a, out) {
    const k = f.scale * (0.3 + 0.7 * f.grow), an = anchor(c, f), t = a.t || 0, r = rng(f.seed + 51);
    for (let i = 0; i < 4; i++) {
      const ox = (r() - 0.5) * 0.7 * k, oy = -(0.12 + r() * 0.5) * k, ph = r() * TAU, sp = 0.5 + r() * 0.5;
      out.push({ k: 'glow', x: an.x + Math.cos(an.dir) * 0.2 * k + ox + Math.sin(t * sp + ph) * 0.06 * k, y: an.y + oy + Math.cos(t * sp * 1.3 + ph) * 0.05 * k, r: (0.05 + r() * 0.045) * k * (1 + 0.12 * Math.sin(t * 2.3 + ph)), core: 0.9 });
    }
  }

  // Will-o'-the-wisp: motes of light drifting upward and fading
  function buildParticles(c, f, a, out) {
    const k = f.scale * (0.3 + 0.7 * f.grow), an = anchor(c, f), t = a.t || 0, r = rng(f.seed + 61);
    for (let i = 0; i < 26; i++) {
      const u0 = r(), sp = 0.08 + r() * 0.12, sx = (r() - 0.5) * 0.7, ph = r() * TAU;
      const life = (t * sp + u0) % 1;
      out.push({ k: 'glow', x: an.x + sx * k + Math.sin(t * 0.9 + ph) * 0.05 * k, y: an.y - life * 0.95 * k, r: (0.012 + r() * 0.02) * k, core: 0.8 * Math.sin(life * Math.PI) });
    }
  }

  const BUILD = { claws: buildClaws, horn: buildHorns, leg: buildLeg, arm: buildArm, talons: buildTalons, spikes: buildSpikes, tail: buildTail, protrusion: buildProtrusion, fur: buildFur, eyes: buildEyes, mouth: buildMouth, tendril: buildTendril, texture: buildTexture,
    neck: buildNeck, fin: buildFin, wing: buildWing, roots: buildRoots, antenna: buildAntenna, leaves: buildLeaves, drape: buildDrape, wraith: buildWraith, flame: buildFlame, lights: buildLights, particles: buildParticles };

  function buildAll(c, anim, t = 0) {
    const rigs = new Map();
    const rank = (f) => (f.type === 'fur' ? 2 : f.type === 'claws' ? 1 : 0);
    const order = c.features.filter((f) => BUILD[f.type]).sort((p, q) => rank(p) - rank(q));
    for (const f of order) {
      const a = Object.assign({}, ZERO, anim && anim.get ? anim.get(f.id) : null, { t });
      const out = [];
      BUILD[f.type](c, f, a, out, rigs);
      out.layer = layerOf(f);
      rigs.set(f.id, out);
    }
    return rigs;
  }
  const FRONT = new Set(['leaves', 'drape', 'flame', 'lights', 'particles']);
  const BEHIND = new Set(['wing', 'wraith']);
  function layerOf(f) {
    if (FRONT.has(f.type)) return 'front';
    if (BEHIND.has(f.type)) return 'back';
    if (f.type === 'fur') return 'front';
    if (f.type === 'claws') return f.target ? 'front' : (f.depth > 0.72 ? 'back' : 'front');
    if (SURFACE.has(f.type)) return 'surface';
    return f.depth > 0.72 ? 'back' : 'front';
  }

  /* ---------------- drawing ---------------- */
  function tubeOutline(ctx, pts) {
    const n = pts.length; if (n < 2) return;
    const Lf = [], Rt = [];
    for (let i = 0; i < n; i++) {
      const p = pts[i], q = pts[Math.min(n - 1, i + 1)], o = pts[Math.max(0, i - 1)];
      const d = Math.atan2(q.y - o.y, q.x - o.x) + Math.PI / 2;
      Lf.push([p.x + Math.cos(d) * p.w, p.y + Math.sin(d) * p.w]);
      Rt.push([p.x - Math.cos(d) * p.w, p.y - Math.sin(d) * p.w]);
    }
    ctx.beginPath();
    ctx.moveTo(Lf[0][0], Lf[0][1]);
    for (let i = 1; i < n - 1; i++) ctx.quadraticCurveTo(Lf[i][0], Lf[i][1], (Lf[i][0] + Lf[i + 1][0]) / 2, (Lf[i][1] + Lf[i + 1][1]) / 2);
    const t = pts[n - 1], tb = pts[n - 2], td = Math.atan2(t.y - tb.y, t.x - tb.x);
    ctx.lineTo(Lf[n - 1][0], Lf[n - 1][1]);
    ctx.quadraticCurveTo(t.x + Math.cos(td) * t.w * 1.4, t.y + Math.sin(td) * t.w * 1.4, Rt[n - 1][0], Rt[n - 1][1]);
    for (let i = n - 2; i > 0; i--) ctx.quadraticCurveTo(Rt[i][0], Rt[i][1], (Rt[i][0] + Rt[i - 1][0]) / 2, (Rt[i][1] + Rt[i - 1][1]) / 2);
    ctx.lineTo(Rt[0][0], Rt[0][1]);
    ctx.closePath();
  }
  function toneGrad(ctx, tone, x0, y0, x1, y1, alpha) {
    const g = ctx.createLinearGradient(x0, y0, x1, y1);
    if (tone === 'horn') { g.addColorStop(0, `rgba(36,33,30,${alpha})`); g.addColorStop(0.55, `rgba(92,86,77,${alpha})`); g.addColorStop(1, `rgba(196,187,170,${alpha})`); }
    else if (tone === 'bone') { g.addColorStop(0, `rgba(120,112,100,${alpha})`); g.addColorStop(1, `rgba(222,214,198,${alpha})`); }
    // tones for horn, bone and hide
    else if (tone === 'hide') { g.addColorStop(0, `rgba(78,74,68,${alpha})`); g.addColorStop(1, `rgba(40,38,35,${alpha})`); }
    else if (tone === 'paleHide') { g.addColorStop(0, `rgba(160,154,144,${alpha})`); g.addColorStop(1, `rgba(96,92,85,${alpha})`); }
    else if (tone === 'bark') { g.addColorStop(0, `rgba(44,41,37,${alpha})`); g.addColorStop(0.6, `rgba(70,65,58,${alpha})`); g.addColorStop(1, `rgba(112,105,94,${alpha})`); }
    else if (tone === 'dark') { g.addColorStop(0, `rgba(30,28,26,${alpha})`); g.addColorStop(1, `rgba(14,13,12,${alpha})`); }
    else { g.addColorStop(0, `rgba(48,45,41,${alpha})`); g.addColorStop(1, `rgba(30,28,26,${alpha})`); }
    return g;
  }
  function drawTube(ctx, p, px, alpha) {
    const pts = p.pts, n = pts.length;
    if (n < 2) return;
    tubeOutline(ctx, pts);
    ctx.fillStyle = toneGrad(ctx, p.tone, pts[0].x, pts[0].y, pts[n - 1].x, pts[n - 1].y, alpha);
    ctx.fill();
    // shadow half: the side turned away from the light
    ctx.save(); ctx.clip();
    ctx.beginPath();
    for (let i = 0; i < n; i++) {
      const q = pts[i], d = (q.dir != null ? q.dir : 0) + Math.PI / 2;
      const s = (Math.cos(d) * L.x + Math.sin(d) * L.y) > 0 ? -1 : 1;
      const x = q.x + Math.cos(d) * q.w * s * 1.3, y = q.y + Math.sin(d) * q.w * s * 1.3;
      i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
    }
    for (let i = n - 1; i >= 0; i--) ctx.lineTo(pts[i].x, pts[i].y);
    ctx.closePath();
    ctx.fillStyle = SOOT(0.38 * alpha); ctx.fill();
    // light flank
    ctx.beginPath();
    for (let i = 0; i < n; i++) {
      const q = pts[i], d = (q.dir != null ? q.dir : 0) + Math.PI / 2;
      const s = (Math.cos(d) * L.x + Math.sin(d) * L.y) > 0 ? 1 : -1;
      const x = q.x + Math.cos(d) * q.w * s * 0.55, y = q.y + Math.sin(d) * q.w * s * 0.55;
      i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
    }
    ctx.lineWidth = Math.max(px * 1.2, (pts[0].w || 0.02) * 0.25);
    ctx.strokeStyle = INK((p.tone === 'horn' ? 0.12 : 0.07) * alpha); ctx.stroke();
    // rings / creases
    if (p.rings) {
      ctx.lineWidth = px * 0.9;
      for (let i = 2; i < n - 1; i += p.rings === 'soft' ? 3 : 2) {
        const q = pts[i], d = (q.dir != null ? q.dir : 0) + Math.PI / 2;
        const tw = p.rings === 'twist' ? 0.6 : 0;
        ctx.beginPath();
        ctx.moveTo(q.x + Math.cos(d + tw) * q.w, q.y + Math.sin(d + tw) * q.w);
        ctx.quadraticCurveTo(q.x + Math.cos(d - Math.PI / 2) * q.w * 0.4, q.y + Math.sin(d - Math.PI / 2) * q.w * 0.4, q.x - Math.cos(d - tw) * q.w, q.y - Math.sin(d - tw) * q.w);
        ctx.strokeStyle = SOOT((p.rings === 'soft' ? 0.35 : 0.55) * alpha); ctx.stroke();
      }
    }
    if (p.joints) {
      for (let i = 1; i < n - 1; i++) {
        if (Math.abs(angDiff(pts[i + 1].dir, pts[i - 1].dir)) > 0.12) {
          const q = pts[i];
          ctx.beginPath(); ctx.arc(q.x, q.y, q.w * 0.55, q.dir + 0.6, q.dir + 2.5);
          ctx.lineWidth = px; ctx.strokeStyle = SOOT(0.45 * alpha); ctx.stroke();
        }
      }
    }
    if (p.suckers) {
      for (let i = 4; i < n - 2; i += 2) {
        const q = pts[i], d = q.dir - Math.PI / 2;
        const x = q.x + Math.cos(d) * q.w * 0.55, y = q.y + Math.sin(d) * q.w * 0.55;
        ctx.beginPath(); ctx.arc(x, y, q.w * 0.32, 0, TAU);
        ctx.fillStyle = SOOT(0.5 * alpha); ctx.fill();
        ctx.lineWidth = px * 0.8; ctx.strokeStyle = INK(0.14 * alpha); ctx.stroke();
      }
    }
    ctx.restore();
    tubeOutline(ctx, pts);
    ctx.lineWidth = px * 1.05; ctx.strokeStyle = INK(0.24 * alpha); ctx.stroke();
  }

  function blobPath(ctx, b) {
    const r = rng(b.seed), n = 22, ph = r() * TAU;
    ctx.beginPath();
    for (let i = 0; i <= n; i++) {
      const t = (i / n) * TAU;
      const w = 1 + Math.sin(t * 3 + ph) * b.wob * 0.5 + Math.sin(t * 5 + ph * 2) * b.wob * 0.3;
      const lx = Math.cos(t) * b.rx * w, ly = Math.sin(t) * b.ry * w;
      const x = b.x + lx * Math.cos(b.rot) - ly * Math.sin(b.rot), y = b.y + lx * Math.sin(b.rot) + ly * Math.cos(b.rot);
      i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
    }
    ctx.closePath();
  }
  function drawBlob(ctx, b, px, alpha) {
    blobPath(ctx, b);
    const R = Math.max(b.rx, b.ry);
    const g = ctx.createRadialGradient(b.x + L.x * R * 0.45, b.y + L.y * R * 0.45, 0, b.x, b.y, R * 1.15);
    if (b.tone === 'dark') { g.addColorStop(0, `rgba(44,41,37,${alpha})`); g.addColorStop(1, `rgba(10,10,9,${alpha})`); }
    else if (b.tone === 'flesh') { g.addColorStop(0, `rgba(82,77,70,${alpha})`); g.addColorStop(0.55, `rgba(40,37,34,${alpha})`); g.addColorStop(1, `rgba(16,15,14,${alpha})`); }
    else { g.addColorStop(0, `rgba(62,58,53,${alpha})`); g.addColorStop(0.6, `rgba(34,32,29,${alpha})`); g.addColorStop(1, `rgba(16,15,14,${alpha})`); }
    ctx.fillStyle = g; ctx.fill();
    ctx.lineWidth = px; ctx.strokeStyle = INK(0.22 * alpha); ctx.stroke();
    if (b.veins) {
      const r = rng(b.seed + 4);
      ctx.save(); blobPath(ctx, b); ctx.clip();
      ctx.lineWidth = px * 0.8; ctx.strokeStyle = SOOT(0.5 * alpha);
      for (let i = 0; i < 4; i++) {
        const a0 = r() * TAU;
        ctx.beginPath(); ctx.moveTo(b.x + Math.cos(a0) * R, b.y + Math.sin(a0) * R);
        ctx.quadraticCurveTo(b.x + (r() - 0.5) * R, b.y + (r() - 0.5) * R, b.x + Math.cos(a0 + 2) * R * 0.3, b.y + Math.sin(a0 + 2) * R * 0.3);
        ctx.stroke();
      }
      ctx.restore();
    }
  }
  function clawPts(p) {
    const n = 8, pts = [];
    let x = p.x, y = p.y, d = p.dir;
    for (let i = 0; i <= n; i++) {
      const u = i / n;
      pts.push({ x, y, w: p.w * Math.pow(1 - u, 0.9) + 0.0015, dir: d });
      d += p.curve * (p.len / n) * (0.5 + u);
      x += Math.cos(d) * p.len / n; y += Math.sin(d) * p.len / n;
    }
    return pts;
  }
  function drawClaw(ctx, p, px, alpha) {
    drawTube(ctx, { pts: clawPts(p), tone: 'bone' }, px, alpha);
  }
  function drawNail(ctx, p, px, alpha) {
    ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.dir);
    ctx.beginPath(); ctx.ellipse(p.len * 0.4, 0, p.len * 0.6, p.w, 0, 0, TAU);
    const g = ctx.createLinearGradient(0, -p.w, 0, p.w);
    g.addColorStop(0, `rgba(214,206,190,${alpha})`); g.addColorStop(1, `rgba(120,112,100,${alpha})`);
    ctx.fillStyle = g; ctx.fill();
    ctx.lineWidth = px * 0.8; ctx.strokeStyle = SOOT(0.6 * alpha); ctx.stroke();
    ctx.restore();
  }
  function drawStrands(ctx, p, px, alpha) {
    const list = p.list;
    ctx.lineCap = 'round';
    ctx.beginPath();
    for (const s of list) { ctx.moveTo(s[0], s[1]); ctx.quadraticCurveTo(s[2], s[3], s[4], s[5]); }
    ctx.lineWidth = px * (p.thin ? 0.8 : 1.25);
    ctx.strokeStyle = p.light ? INK(0.16 * alpha) : `rgba(9,8,8,${0.85 * alpha})`; ctx.stroke();
    ctx.beginPath();
    for (let i = 0; i < list.length; i += 3) { const s = list[i]; ctx.moveTo(s[0], s[1]); ctx.quadraticCurveTo(s[2], s[3], s[4], s[5]); }
    ctx.lineWidth = px * 0.7;
    ctx.strokeStyle = INK((p.thin ? 0.22 : 0.13) * alpha); ctx.stroke();
    ctx.lineCap = 'butt';
  }

  /* eyes */
  function drawEye(ctx, e, o, px, alpha) {
    const s = e.s; if (s < 0.004) return;
    const open = clamp(o.eyeOpen ? o.eyeOpen({ id: e.fid }) : 0.9, 0, 1);
    const look = o.look ? o.look({ id: e.fid, tilt: e.tilt, angle: 0 }) : { x: 0, y: 0 };
    const dil = o.dilation ? o.dilation({ id: e.fid }) : 1;
    ctx.save(); ctx.globalAlpha *= alpha;
    ctx.translate(e.x, e.y); ctx.rotate(e.tilt);
    const h = s * e.asp;
    if (e.ember) {                                     // v12: glowing red points, no visible eyeball
      const og = ctx.createRadialGradient(0, 0, 0, 0, 0, s * 3.2);
      og.addColorStop(0, `rgba(150,22,12,${0.55 * open})`); og.addColorStop(1, 'rgba(150,22,12,0)');
      ctx.fillStyle = og; ctx.beginPath(); ctx.arc(0, 0, s * 3.2, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.ellipse(0, 0, s, Math.max(h * open, s * 0.06), 0, 0, TAU);
      const cg = ctx.createRadialGradient(0, 0, 0, 0, 0, s);
      cg.addColorStop(0, `rgba(255,236,226,${open})`); cg.addColorStop(0.35, `rgba(236,90,62,${open})`); cg.addColorStop(1, `rgba(120,16,10,${0.9 * open})`);
      ctx.fillStyle = cg; ctx.fill();
      ctx.restore();
      return;
    }
    if (e.red) {
      const gl = ctx.createRadialGradient(0, 0, s * 0.3, 0, 0, s * 1.9);
      gl.addColorStop(0, `rgba(110,18,12,${0.32 * open})`); gl.addColorStop(1, 'rgba(110,18,12,0)');
      ctx.fillStyle = gl; ctx.beginPath(); ctx.arc(0, 0, s * 1.9, 0, TAU); ctx.fill();
    }
    const sg = ctx.createRadialGradient(0, 0, s * 0.2, 0, 0, s * 1.8);
    sg.addColorStop(0, SOOT(0.8)); sg.addColorStop(0.6, SOOT(0.35)); sg.addColorStop(1, SOOT(0));
    ctx.fillStyle = sg; ctx.beginPath(); ctx.ellipse(0, 0, s * 1.8, h * 2.4 + s * 0.35, 0, 0, TAU); ctx.fill();
    ctx.lineWidth = px * 0.9; ctx.strokeStyle = INK(0.1);
    for (let k = 1; k <= 2; k++) {
      ctx.beginPath(); ctx.ellipse(e.sk * s * 0.2, -h * 0.2 * k, s * (1 + k * 0.18), h * (1.1 + k * 0.45), 0, Math.PI * 1.12, Math.PI * 1.88); ctx.stroke();
    }
    if (e.brow) {
      ctx.beginPath(); ctx.moveTo(-s * 1.2, -h * 1.6 - s * 0.25 * e.brow); ctx.quadraticCurveTo(0, -h * 2.6, s * 1.2, -h * 1.6 + s * 0.25 * e.brow);
      ctx.lineWidth = s * 0.28; ctx.strokeStyle = SOOT(0.85); ctx.stroke();
      ctx.lineWidth = px; ctx.strokeStyle = INK(0.12); ctx.stroke();
    }
    const ho = Math.max(h * open, 0.0001), sk = e.sk * s;
    const r = rng(e.seed);
    const jag = e.irregular ? [r(), r(), r(), r()] : null;
    const opening = () => {
      ctx.beginPath(); ctx.moveTo(-s, 0);
      if (jag) {
        ctx.bezierCurveTo(-s * 0.6, -ho * (1.6 + jag[0]), s * 0.3 + sk, -ho * (2.2 + jag[1] * 0.6), s, -ho * 0.15);
        ctx.bezierCurveTo(s * 0.7, ho * (1.4 + jag[2]), -s * 0.4, ho * (1.8 + jag[3]), -s, 0);
      } else if (e.round) {
        ctx.bezierCurveTo(-s, -ho * 1.35, s, -ho * 1.35, s, 0); ctx.bezierCurveTo(s, ho * 1.3, -s, ho * 1.3, -s, 0);
      } else {
        ctx.quadraticCurveTo(sk, -ho * 2, s, 0); ctx.quadraticCurveTo(-sk * 0.6, ho * 1.7, -s, 0);
      }
      ctx.closePath();
    };
    if (e.hollow) {
      ctx.save(); opening();
      const hg = ctx.createRadialGradient(0, 0, 0, 0, 0, s * 1.05);
      hg.addColorStop(0, '#000'); hg.addColorStop(0.75, '#020202'); hg.addColorStop(1, '#1a1816');
      ctx.fillStyle = hg; ctx.fill(); ctx.clip();
      ctx.lineWidth = px; ctx.strokeStyle = INK(0.1);
      ctx.beginPath(); ctx.ellipse(0, ho * 0.2, s * 0.7, Math.max(ho, px) * 0.9, 0, Math.PI * 0.15, Math.PI * 0.85); ctx.stroke();
      const lx = clamp(look.x, -1, 1) * s * 0.3, ly = clamp(look.y, -1, 1) * h * 0.3;
      ctx.fillStyle = INK(0.3 * open); ctx.beginPath(); ctx.arc(lx, ly, Math.max(s * 0.04, px * 0.8), 0, TAU); ctx.fill();
      ctx.restore();
      opening(); ctx.lineWidth = px * 1.4; ctx.strokeStyle = SOOT(0.95); ctx.stroke();
      ctx.restore();
      return;
    }
    if (open > 0.04) {
      ctx.save(); opening();
      const eg = ctx.createRadialGradient(-s * 0.2, -h * 0.3, 0, 0, 0, s * 1.1);
      if (e.red) { eg.addColorStop(0, '#6d635a'); eg.addColorStop(1, '#231d1a'); }
      else { eg.addColorStop(0, '#d6d1c6'); eg.addColorStop(0.7, '#969188'); eg.addColorStop(1, '#46433e'); }
      ctx.fillStyle = eg; ctx.fill(); ctx.clip();
      const lx = clamp(look.x, -1, 1) * s * 0.42, ly = clamp(look.y, -1, 1) * h * 0.5;
      const ir = s * (e.pupil === 'void' ? 0.7 : e.round ? 0.5 : 0.6);
      ctx.beginPath(); ctx.arc(lx, ly, ir, 0, TAU);
      const ig = ctx.createRadialGradient(lx, ly, ir * 0.15, lx, ly, ir);
      if (e.red) { ig.addColorStop(0, '#2d0806'); ig.addColorStop(0.55, '#7d1a12'); ig.addColorStop(0.85, '#4e0f0b'); ig.addColorStop(1, '#170403'); }
      else if (e.pale) { ig.addColorStop(0, '#5b574f'); ig.addColorStop(0.7, '#9b968c'); ig.addColorStop(1, '#2a2825'); }
      else { ig.addColorStop(0, '#2c2a27'); ig.addColorStop(0.8, '#45423d'); ig.addColorStop(1, '#151413'); }
      ctx.fillStyle = ig; ctx.fill();
      ctx.lineWidth = px * 0.7; ctx.strokeStyle = 'rgba(0,0,0,0.35)';
      for (let k = 0; k < 12; k++) {
        const aa = (k / 12) * TAU + e.seed;
        ctx.beginPath(); ctx.moveTo(lx + Math.cos(aa) * ir * 0.35, ly + Math.sin(aa) * ir * 0.35); ctx.lineTo(lx + Math.cos(aa + 0.2) * ir * 0.95, ly + Math.sin(aa + 0.2) * ir * 0.95); ctx.stroke();
      }
      ctx.fillStyle = '#030303';
      const pr = ir * 0.5 * dil;
      ctx.beginPath();
      if (e.pupil === 'slit') ctx.ellipse(lx, ly, pr * 0.22, ir * 0.9, 0, 0, TAU);
      else if (e.pupil === 'void') ctx.arc(lx, ly, ir * 0.92, 0, TAU);
      else if (e.pupil === 'pinhole') ctx.arc(lx, ly, pr * 0.35, 0, TAU);
      else if (e.pupil === 'bar') ctx.ellipse(lx, ly, ir * 0.82, Math.max(pr * 0.26, ir * 0.12), 0, 0, TAU);
      else ctx.arc(lx, ly, pr, 0, TAU);
      ctx.fill();
      ctx.fillStyle = INK(e.red ? 0.45 : 0.75);
      ctx.beginPath(); ctx.arc(lx - ir * 0.35, ly - ir * 0.4, Math.max(ir * 0.11, 0.6 * px), 0, TAU); ctx.fill();
      const lg = ctx.createLinearGradient(0, -ho * 1.2, 0, ho * 0.2);
      lg.addColorStop(0, SOOT(0.7)); lg.addColorStop(1, SOOT(0));
      ctx.fillStyle = lg; ctx.fillRect(-s * 1.2, -ho * 2.4, s * 2.4, ho * 2.6);
      ctx.restore();
      opening(); ctx.lineWidth = px * 1.3; ctx.strokeStyle = SOOT(0.9); ctx.stroke();
    } else {
      ctx.beginPath(); ctx.moveTo(-s, 0); ctx.quadraticCurveTo(sk, s * 0.05, s, 0);
      ctx.lineWidth = px * 1.4; ctx.strokeStyle = SOOT(0.95); ctx.stroke();
    }
    ctx.restore();
  }

  /* mouths */
  const mouthTeeth = new Map();
  function teethFor(p) {
    const key = p.seed + ':' + p.m.up;
    if (mouthTeeth.has(key)) return mouthTeeth.get(key);
    const r = rng(p.seed), m = p.m, t = { up: [], lo: [], up2: [] };
    for (let i = 0; i < m.up; i++) t.up.push({ u: (i + 0.5) / m.up * 2 - 1 + (m.irregular ? (r() - 0.5) * 0.12 : 0), l: m.irregular ? 0.6 + r() * 0.9 : 0.85 + r() * 0.25, a: m.irregular ? (r() - 0.5) * 0.5 : (r() - 0.5) * 0.08 });
    for (let i = 0; i < m.lo; i++) t.lo.push({ u: (i + 0.5) / m.lo * 2 - 1 + (m.irregular ? (r() - 0.5) * 0.12 : 0), l: m.irregular ? 0.55 + r() * 0.8 : 0.8 + r() * 0.25, a: m.irregular ? (r() - 0.5) * 0.5 : (r() - 0.5) * 0.08 });
    if (m.rows === 2) for (let i = 0; i < m.up - 2; i++) t.up2.push({ u: (i + 1) / (m.up - 1) * 2 - 1, l: 0.5 + r() * 0.5, a: (r() - 0.5) * 0.6 });
    mouthTeeth.set(key, t);
    return t;
  }
  function drawMouth(ctx, p, px, alpha) {
    const m = p.m, W = p.W, H = p.H * p.open * 1.6 + p.H * 0.25, sk = (m.sk || 0) * W;
    const t = teethFor(p);
    ctx.save(); ctx.globalAlpha *= alpha;
    ctx.translate(p.x, p.y); ctx.rotate(p.rot);
    // fold of skin around the opening
    const sg = ctx.createRadialGradient(0, 0, W * 0.3, 0, 0, W * 1.45);
    sg.addColorStop(0, SOOT(0.65)); sg.addColorStop(1, SOOT(0));
    ctx.fillStyle = sg; ctx.beginPath(); ctx.ellipse(0, 0, W * 1.45, H * 2 + W * 0.25, 0, 0, TAU); ctx.fill();
    const upY = (u) => { const x = u * W; const c = -H * (1 - u * u) + sk * 0.25 * u * (1 - u * u); return [x + sk * 0.2 * (1 - u * u), c]; };
    const loY = (u) => { const x = u * W; const c = H * 1.15 * (1 - u * u) * (1 + (m.sk || 0) * u * 0.6); return [x - sk * 0.15 * (1 - u * u), c]; };
    const cavity = () => {
      ctx.beginPath(); ctx.moveTo(-W, 0);
      for (let i = 1; i <= 16; i++) { const [x, y] = upY(-1 + (i / 16) * 2); ctx.lineTo(x, y); }
      for (let i = 15; i >= 0; i--) { const [x, y] = loY(-1 + (i / 16) * 2); ctx.lineTo(x, y); }
      ctx.closePath();
    };
    cavity();
    const cg = ctx.createRadialGradient(0, H * 0.2, 0, 0, 0, W);
    cg.addColorStop(0, '#2a0d0b'); cg.addColorStop(0.45, '#0d0605'); cg.addColorStop(1, '#030202');
    ctx.fillStyle = cg; ctx.fill();
    ctx.save(); ctx.clip();
    const T = m.t * p.ks;
    const tooth = (x, y, len, w, ang, down) => {
      ctx.save(); ctx.translate(x, y); ctx.rotate(ang);
      const dir = down ? 1 : -1;
      ctx.beginPath(); ctx.moveTo(-w / 2, -dir * len * 0.15);
      ctx.quadraticCurveTo(-w * 0.35, dir * len * 0.55, 0, dir * len);
      ctx.quadraticCurveTo(w * 0.35, dir * len * 0.55, w / 2, -dir * len * 0.15); ctx.closePath();
      const g = ctx.createLinearGradient(0, -dir * len * 0.1, 0, dir * len);
      g.addColorStop(0, '#6d665b'); g.addColorStop(0.5, '#cfc7b6'); g.addColorStop(1, '#e8e0cf');
      ctx.fillStyle = g; ctx.fill();
      ctx.lineWidth = px * 0.8; ctx.strokeStyle = SOOT(0.6); ctx.stroke();
      ctx.restore();
    };
    for (const d of t.up2) { const [x, y] = upY(d.u); tooth(x, y + T * 0.35, T * d.l * 0.7, T * 0.6, d.a, true); }
    ctx.fillStyle = SOOT(0.35); ctx.fillRect(-W, -H * 1.2, W * 2, H * 0.1);
    for (const d of t.up) { const [x, y] = upY(d.u); tooth(x, y - T * 0.1, T * d.l * (1 - Math.abs(d.u) * 0.3), T * 0.75 * (W * 2 / m.up / T > 1.4 ? 1.3 : 1), d.a, true); }
    for (const d of t.lo) { const [x, y] = loY(d.u); tooth(x, y + T * 0.1, T * d.l * (1 - Math.abs(d.u) * 0.3), T * 0.72 * (W * 2 / m.lo / T > 1.4 ? 1.3 : 1), d.a, false); }
    ctx.restore();
    // lips
    ctx.beginPath(); ctx.moveTo(-W, 0); for (let i = 1; i <= 16; i++) { const [x, y] = upY(-1 + (i / 16) * 2); ctx.lineTo(x, y); }
    ctx.lineWidth = px * 1.6; ctx.strokeStyle = SOOT(0.9); ctx.stroke();
    ctx.save(); ctx.translate(0, -px * 1.6); ctx.lineWidth = px; ctx.strokeStyle = INK(0.22); ctx.stroke(); ctx.restore();
    ctx.beginPath(); ctx.moveTo(-W, 0); for (let i = 1; i <= 16; i++) { const [x, y] = loY(-1 + (i / 16) * 2); ctx.lineTo(x, y); }
    ctx.lineWidth = px * 1.4; ctx.strokeStyle = SOOT(0.85); ctx.stroke();
    ctx.save(); ctx.translate(0, px * 2); ctx.lineWidth = px; ctx.strokeStyle = INK(0.1); ctx.stroke(); ctx.restore();
    // corner creases
    ctx.lineWidth = px * 0.9; ctx.strokeStyle = SOOT(0.6);
    for (const s of [-1, 1]) { ctx.beginPath(); ctx.moveTo(s * W, 0); ctx.quadraticCurveTo(s * W * 1.12, -H * 0.4, s * W * 1.2, -H * 0.1); ctx.stroke(); }
    if (m.fangs) {
      for (const s of [-1, 1]) {
        const [x, y] = upY(s * 0.42);
        drawTube(ctx, { pts: clawPts({ x, y: y + px, dir: Math.PI / 2 - s * 0.08, len: m.fangs * p.ks, w: T * 0.55, curve: s * 0.5 }), tone: 'bone' }, px, 1);
      }
    }
    if (m.flap) {
      const r = rng(p.seed + 2);
      ctx.beginPath(); ctx.moveTo(-W * 1.35, -H * 2.2);
      ctx.lineTo(W * 0.05, -H * 2.4);
      for (let i = 0; i <= 8; i++) ctx.lineTo(W * (0.05 + (r() - 0.5) * 0.18), -H * 2.4 + (i / 8) * H * 4.8);
      ctx.lineTo(-W * 1.35, H * 2.6); ctx.closePath();
      const fg = ctx.createLinearGradient(-W, 0, W * 0.1, 0);
      fg.addColorStop(0, 'rgba(40,38,35,0.0)'); fg.addColorStop(0.35, 'rgba(42,40,37,0.97)'); fg.addColorStop(1, 'rgba(34,32,29,1)');
      ctx.fillStyle = fg; ctx.fill();
      ctx.beginPath(); ctx.moveTo(W * 0.05, -H * 2.4);
      const r2 = rng(p.seed + 2); r2(); r2();
      for (let i = 0; i <= 8; i++) ctx.lineTo(W * (0.05 + (rng(p.seed + 2 + i)() - 0.5) * 0.18), -H * 2.4 + (i / 8) * H * 4.8);
      ctx.lineWidth = px; ctx.strokeStyle = INK(0.2); ctx.stroke();
    }
    ctx.restore();
  }

  /* attachment: soft skin collar where a part meets the body */
  function drawCollar(ctx, p, px, alpha) {
    const q = p.pts[0], r = q.w * 1.9;
    const g = ctx.createRadialGradient(q.x, q.y, 0, q.x, q.y, r);
    g.addColorStop(0, `rgba(44,41,38,${0.95 * alpha})`); g.addColorStop(0.6, `rgba(34,32,29,${0.6 * alpha})`); g.addColorStop(1, 'rgba(30,28,26,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(q.x, q.y, r, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.arc(q.x, q.y, q.w * 1.15, q.dir + Math.PI * 0.55, q.dir + Math.PI * 1.45);
    ctx.lineWidth = px; ctx.strokeStyle = SOOT(0.6 * alpha); ctx.stroke();
  }

  /* v12 · membranes: wings, fins, leaves, fabric and ghostly forms */
  const MEMBRANE = {
    wing: { a: [26, 24, 22], b: [74, 70, 64], op: 0.96, rib: 0.55, edge: 0.2 },
    fin: { a: [32, 30, 27], b: [96, 91, 83], op: 0.86, rib: 0.5, edge: 0.18 },
    leaf: { a: [30, 31, 27], b: [112, 112, 100], op: 0.97, rib: 0.45, edge: 0.16 },
    fabric: { a: [150, 147, 140], b: [222, 219, 211], op: 0.42, rib: 0.18, edge: 0.14, pale: true },
    ghost: { a: [120, 120, 118], b: [214, 214, 210], op: 0.27, rib: 0, edge: 0.06, pale: true },
  };
  function polyPath(ctx, pts) {
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) {
      const q = pts[i], n = pts[(i + 1) % pts.length];
      ctx.quadraticCurveTo(q[0], q[1], (q[0] + n[0]) / 2, (q[1] + n[1]) / 2);
    }
    ctx.closePath();
  }
  function drawMembrane(ctx, p, px, alpha) {
    const T = MEMBRANE[p.tone] || MEMBRANE.wing, pts = p.pts;
    if (!pts || pts.length < 3) return;
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const q of pts) { x0 = Math.min(x0, q[0]); y0 = Math.min(y0, q[1]); x1 = Math.max(x1, q[0]); y1 = Math.max(y1, q[1]); }
    const op = T.op * alpha;
    polyPath(ctx, pts);
    const g = ctx.createLinearGradient(x0 + (x1 - x0) * (0.5 + L.x * 0.5), y0 + (y1 - y0) * (0.5 + L.y * 0.5), x0 + (x1 - x0) * (0.5 - L.x * 0.5), y0 + (y1 - y0) * (0.5 - L.y * 0.5));
    g.addColorStop(0, `rgba(${T.b[0]},${T.b[1]},${T.b[2]},${op})`); g.addColorStop(1, `rgba(${T.a[0]},${T.a[1]},${T.a[2]},${op})`);
    ctx.fillStyle = g; ctx.fill();
    ctx.save(); ctx.clip();
    if (T.rib && p.ribs) {
      ctx.lineCap = 'round';
      for (const rb of p.ribs) {
        ctx.beginPath(); ctx.moveTo(rb[0], rb[1]); ctx.lineTo(rb[2], rb[3]);
        ctx.lineWidth = px * 1.4; ctx.strokeStyle = T.pale ? INK(T.rib * 0.5 * alpha) : SOOT(T.rib * alpha); ctx.stroke();
        ctx.lineWidth = px * 0.7; ctx.strokeStyle = INK(0.06 * alpha); ctx.stroke();
      }
    }
    if (!T.pale) {                                    // fine membrane grain
      const r = rng(Math.floor(x0 * 1e4) ^ 77);
      ctx.lineWidth = px * 0.6; ctx.strokeStyle = SOOT(0.25 * alpha);
      for (let i = 0; i < 26; i++) {
        const sx = lerp(x0, x1, r()), sy = lerp(y0, y1, r()), a0 = r() * TAU, l = (x1 - x0 + y1 - y0) * 0.04;
        ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(sx + Math.cos(a0) * l, sy + Math.sin(a0) * l); ctx.stroke();
      }
    }
    ctx.restore();
    if (p.holes) for (const [hx, hy, hr] of p.holes) {
      ctx.beginPath(); ctx.ellipse(hx, hy, hr, hr * 0.8, hx * 3, 0, TAU);
      ctx.fillStyle = `rgba(4,4,4,${0.92 * alpha})`; ctx.fill();
      ctx.lineWidth = px; ctx.strokeStyle = INK(0.16 * alpha); ctx.stroke();
    }
    polyPath(ctx, pts);
    ctx.lineWidth = px * 1.05; ctx.strokeStyle = T.pale ? INK(T.edge * alpha * 2) : INK(T.edge * alpha); ctx.stroke();
  }
  /* v12 · light: orbs, motes and cold flames (added light, never a fill) */
  function drawGlow(ctx, p, px, alpha) {
    const a = alpha * (p.core == null ? 1 : p.core);
    if (a <= 0.004) return;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    if (p.flame) {
      const d = p.dir, h = p.h, w = p.w;
      const tx = p.x + Math.cos(d) * h, ty = p.y + Math.sin(d) * h;
      const nx = Math.cos(d + Math.PI / 2), ny = Math.sin(d + Math.PI / 2);
      const halo = ctx.createRadialGradient(p.x + Math.cos(d) * h * 0.3, p.y + Math.sin(d) * h * 0.3, 0, p.x + Math.cos(d) * h * 0.3, p.y + Math.sin(d) * h * 0.3, p.r);
      halo.addColorStop(0, `rgba(226,230,224,${0.16 * a})`); halo.addColorStop(1, 'rgba(226,230,224,0)');
      ctx.fillStyle = halo; ctx.beginPath(); ctx.arc(p.x + Math.cos(d) * h * 0.3, p.y + Math.sin(d) * h * 0.3, p.r, 0, TAU); ctx.fill();
      ctx.beginPath();
      ctx.moveTo(p.x + nx * w, p.y + ny * w);
      ctx.bezierCurveTo(p.x + nx * w * 1.3 + Math.cos(d) * h * 0.45, p.y + ny * w * 1.3 + Math.sin(d) * h * 0.45, tx + nx * w * 0.25, ty + ny * w * 0.25, tx, ty);
      ctx.bezierCurveTo(tx - nx * w * 0.25, ty - ny * w * 0.25, p.x - nx * w * 1.3 + Math.cos(d) * h * 0.45, p.y - ny * w * 1.3 + Math.sin(d) * h * 0.45, p.x - nx * w, p.y - ny * w);
      ctx.quadraticCurveTo(p.x - Math.cos(d) * w * 0.8, p.y - Math.sin(d) * w * 0.8, p.x + nx * w, p.y + ny * w);
      const g = ctx.createLinearGradient(p.x, p.y, tx, ty);
      g.addColorStop(0, `rgba(240,244,236,${0.7 * a})`); g.addColorStop(0.5, `rgba(176,190,182,${0.35 * a})`); g.addColorStop(1, 'rgba(120,140,135,0)');
      ctx.fillStyle = g; ctx.fill();
    } else {
      const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r * 2.6);
      g.addColorStop(0, `rgba(246,248,240,${0.85 * a})`); g.addColorStop(0.18, `rgba(214,222,214,${0.5 * a})`); g.addColorStop(1, 'rgba(160,176,170,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(p.x, p.y, p.r * 2.6, 0, TAU); ctx.fill();
    }
    ctx.restore();
  }

  function drawPrim(ctx, p, o, px, alpha) {
    switch (p.k) {
      case 'membrane': drawMembrane(ctx, p, px, alpha); break;
      case 'glow': drawGlow(ctx, p, px, alpha); break;
      case 'tube': drawTube(ctx, p, px, alpha); break;
      case 'blob': drawBlob(ctx, p, px, alpha); break;
      case 'claw': drawClaw(ctx, p, px, alpha); break;
      case 'nail': drawNail(ctx, p, px, alpha); break;
      case 'strands': drawStrands(ctx, p, px, alpha); break;
      case 'eye': drawEye(ctx, p, o, px, alpha); break;
      case 'mouth': drawMouth(ctx, p, px, alpha); break;
      case 'texture': break;          // drawn by render.js inside the body clip
      default: break;
    }
  }
  /* draw one layer: 'back' (grows from behind the silhouette), 'surface', 'front' */
  // selective illumination of eyes and teeth (PRESENCE and after)
  function glowPrim(ctx, p, o, a) {
    const g = o.glow * a;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    if (p.k === 'eye') {
      if (p.hollow) { ctx.restore(); return; }
      const open = o.eyeOpen ? clamp(o.eyeOpen({ id: p.fid }), 0, 1) : 0.9;
      const r = p.s * (p.ember ? 5 : p.red ? 2.4 : 1.6);
      const gr = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, r);
      if (p.red || p.ember) { gr.addColorStop(0, `rgba(150,26,16,${(p.ember ? 0.5 : 0.32) * g * open})`); gr.addColorStop(1, 'rgba(150,26,16,0)'); }
      else { gr.addColorStop(0, `rgba(235,231,221,${0.09 * g * open})`); gr.addColorStop(1, 'rgba(235,231,221,0)'); }
      ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, TAU); ctx.fill();
    } else {
      const r = p.W * 1.1;
      const gr = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, r);
      gr.addColorStop(0, `rgba(235,231,221,${0.06 * g})`); gr.addColorStop(1, 'rgba(235,231,221,0)');
      ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, TAU); ctx.fill();
    }
    ctx.restore();
  }
  function drawLayer(ctx, c, rigs, o, px, layer, alpha = 1) {
    for (const f of c.features) {
      const rig = rigs.get(f.id);
      if (!rig || rig.layer !== layer) continue;
      const a = alpha * (o.featureAlpha ? o.featureAlpha(f) : 1);
      if (a <= 0.003) continue;
      for (const p of rig) {
        drawPrim(ctx, p, o, px, a);
        if (o.glow > 0 && (p.k === 'eye' || p.k === 'mouth')) glowPrim(ctx, p, o, a);
      }
      if (layer === 'front' && f.type !== 'fur') {
        for (const p of rig) if (p.k === 'tube' && p.base === false) drawCollar(ctx, p, px, a);
      }
    }
  }
  /* inside the body clip: shading where parts grow out from under the skin */
  function drawRoots(ctx, c, rigs, px) {
    for (const f of c.features) {
      const rig = rigs.get(f.id);
      if (!rig || rig.layer !== 'back') continue;
      for (const p of rig) {
        if (p.k !== 'tube' || !p.base) continue;
        const q = p.pts[0], r = q.w * 2.4;
        const g = ctx.createRadialGradient(q.x, q.y, 0, q.x, q.y, r);
        g.addColorStop(0, SOOT(0.5)); g.addColorStop(1, SOOT(0));
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(q.x, q.y, r, 0, TAU); ctx.fill();
        ctx.beginPath(); ctx.arc(q.x, q.y, q.w * 1.6, q.dir + Math.PI * 0.6, q.dir + Math.PI * 1.4);
        ctx.lineWidth = px; ctx.strokeStyle = INK(0.07); ctx.stroke();
      }
    }
  }

  /* ---------------- geometry queries ---------------- */
  function primPoints(p, acc) {
    switch (p.k) {
      case 'membrane': for (const q of p.pts) acc(q[0], q[1], 0.01); break;
      case 'glow': if (p.flame) { acc(p.x, p.y, p.w); acc(p.x + Math.cos(p.dir) * p.h, p.y + Math.sin(p.dir) * p.h, p.w * 0.5); } else acc(p.x, p.y, p.r * 1.2); break;
      case 'tube': for (const q of p.pts) acc(q.x, q.y, q.w); break;
      case 'blob': acc(p.x, p.y, Math.max(p.rx, p.ry) * 1.15); break;
      case 'claw': for (const q of clawPts(p)) acc(q.x, q.y, q.w); break;
      case 'nail': acc(p.x + Math.cos(p.dir) * p.len, p.y + Math.sin(p.dir) * p.len, p.w); acc(p.x, p.y, p.w); break;
      case 'strands': for (let i = 0; i < p.list.length; i += 2) { const s = p.list[i]; acc(s[4], s[5], 0.004); acc(s[2], s[3], 0.004); } break;
      case 'eye': acc(p.x, p.y, p.s * 1.35); break;
      case 'mouth': { const r = Math.max(p.W * 1.15, p.H * 2.5); acc(p.x, p.y, r); if (p.m.fangs) acc(p.x, p.y + p.m.fangs * p.ks + p.H, p.W * 0.3); break; }
      case 'texture': acc(p.x, p.y, p.r); break;
      default: break;
    }
  }
  function inPoly(pts, x, y) {
    let inside = false;
    for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
      const xi = pts[i][0], yi = pts[i][1], xj = pts[j][0], yj = pts[j][1];
      if (((yi > y) !== (yj > y)) && x < ((xj - xi) * (y - yi)) / (yj - yi + 1e-9) + xi) inside = !inside;
    }
    return inside;
  }
  function featureBounds(rig) {
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const p of rig) primPoints(p, (x, y, w) => { x0 = Math.min(x0, x - w); y0 = Math.min(y0, y - w); x1 = Math.max(x1, x + w); y1 = Math.max(y1, y + w); });
    return { x0, y0, x1, y1, cx: (x0 + x1) / 2, cy: (y0 + y1) / 2, r: Math.max(x1 - x0, y1 - y0) / 2 };
  }
  // distance from a local point to the nearest solid part of a rig (strands thinned)
  function rigDistance(rig, x, y) {
    let best = Infinity;
    for (const p of rig) {
      if (p.k === 'strands') {
        for (let i = 0; i < p.list.length; i += 3) { const s = p.list[i]; best = Math.min(best, Math.hypot(s[2] - x, s[3] - y) - 0.03, Math.hypot(s[0] - x, s[1] - y) - 0.03); }
      } else if (p.k === 'membrane' && inPoly(p.pts, x, y)) best = Math.min(best, -0.01);
      else primPoints(p, (qx, qy, w) => { best = Math.min(best, Math.hypot(qx - x, qy - y) - Math.max(w, 0.035)); });
    }
    return best;
  }
  function hit(c, rigs, x, y, tol = 0.04) {
    let best = null, bd = tol;
    // smaller/finer parts win over large fields at equal distance
    for (const f of c.features) {
      const rig = rigs.get(f.id); if (!rig) continue;
      const d = rigDistance(rig, x, y) + (f.type === 'fur' ? 0.05 : f.type === 'texture' ? 0.04 : 0);
      if (d < bd) { bd = d; best = f; }
    }
    return best;
  }
  // pose extent of all anatomy (for containment), relative to centre, rotated & scaled
  function extentInto(rigs, acc) { for (const rig of rigs.values()) for (const p of rig) primPoints(p, acc); }

  /* ---------------- thumbnails ---------------- */
  const thumbCache = new Map();
  function thumbnail(key, size = 96) {
    if (thumbCache.has(key + size)) return thumbCache.get(key + size);
    const it = ITEMS[key];
    const c = new FTS.Creature(1234567);
    for (let i = 0; i < c.base.length; i++) c.base[i] = 1 + 0.06 * Math.sin((i / c.base.length) * TAU * 3);
    c.computeRadii();
    const r = FTS.mulberry32(99);
    const surface = SURFACE.has(it.type) || isPatchy(it);
    const ANG = { leg: Math.PI / 2 + 0.2, arm: 0.2, tendril: 0.7, claws: -0.3, neck: -0.5, tail: 0.25, fin: -0.9, wing: -0.35, roots: Math.PI / 2, antenna: -Math.PI / 2, leaves: -Math.PI / 2, drape: -Math.PI / 2 + 0.3, wraith: 0.1, flame: -Math.PI / 2, lights: -Math.PI / 2, particles: -Math.PI / 2 };
    const ang = surface ? -Math.PI / 2 : ANG[it.type] != null ? ANG[it.type] : -Math.PI / 2 - 0.2;
    const f = create(key, r, ang, surface ? (it.type === 'texture' ? 0.45 : 0.42) : 0.9, { scale: 1, grow: 1, len: 1, side: 1 });
    if (f.type === 'tendril') { f.length = f.lengthT; f.curl = 0.6; }
    if (f.variant === 'limb') {
      const leg = create('leg-muscular', r, ang, 0.9, { scale: 1, grow: 1, side: 1 });
      leg.angle = leg.angleT = Math.PI / 2 + 0.25; c.features.push(leg); f.target = leg.id; f.angle = f.angleT = leg.angle;
    }
    c.features.push(f);
    const rigs = buildAll(c, null, 1.3);
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const rig of rigs.values()) for (const p of rig) primPoints(p, (x, y, w) => { x0 = Math.min(x0, x - w); y0 = Math.min(y0, y - w); x1 = Math.max(x1, x + w); y1 = Math.max(y1, y + w); });
    if (!surface) {       // keep a sliver of the body the part grows from
      const ax = Math.cos(ang) * c.radiusAt(ang), ay = Math.sin(ang) * c.radiusAt(ang);
      x0 = Math.min(x0, ax - 0.06); x1 = Math.max(x1, ax + 0.06); y0 = Math.min(y0, ay - 0.06); y1 = Math.max(y1, ay + 0.06);
    }
    // the preview is shown through a soft circular mask: keep the part inside it
    const span = Math.max(x1 - x0, y1 - y0) * (surface ? 1.7 : 1.42) + 0.04;
    const mx = (x0 + x1) / 2, my = (y0 + y1) / 2;
    x0 = mx - span / 2; x1 = mx + span / 2; y0 = my - span / 2; y1 = my + span / 2;
    const cv = document.createElement('canvas');
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    cv.width = cv.height = size * dpr;
    const ctx = cv.getContext('2d');
    ctx.scale(dpr, dpr);
    const S = size / Math.max(x1 - x0, y1 - y0, 0.3);
    FTS.Render.drawCreature(ctx, c, {
      x: size / 2 - ((x0 + x1) / 2) * S, y: size / 2 - ((y0 + y1) / 2) * S, S, shadow: false, ambiguity: false, crisp: 1, t: 1.3,
      eyeOpen: () => 0.9, look: () => ({ x: 0.2, y: 0.1 }), plain: true,
    });
    const url = cv.toDataURL('image/png');
    thumbCache.set(key + size, url);
    return url;
  }

  function drawRig(ctx, rig, o, px, alpha) { for (const p of rig) drawPrim(ctx, p, o, px, alpha); }

  FTS.Anatomy = {
    drawRig, drawPrim, chain, furAlong, limbTip, rigDistance, CAT_OF_TYPE, LIB, CATS, ITEMS, RIM, SURFACE, LIMBLIKE, ELONGATED, MOVING, FLOWING, isPatchy,
    create, buildAll, drawLayer, drawRoots, hit, featureBounds, extentInto, thumbnail, isRim, layerOf,
  };
})();

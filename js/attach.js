/* ==========================================================================
   FEAR TAKES SHAPE — attach.js
   Feature attachment: chooses where a newly added feature grows, using the
   captured silhouette. Placement is organic and allows asymmetry, but
   avoids piling new parts on top of existing ones.

     eyes     anywhere on the upper and middle body surface
     teeth    lower and middle surface, away from eyes
     horns    the upper / outer contour, preferring parts that bulge out
     limbs    legs below, arms at the sides, tentacles anywhere low or wide
     claws    the end of a limb that has no claws yet; else the contour
     fur      the upper / back contour (patches: on the surface)
   ========================================================================== */
(function () {
  'use strict';
  const FTS = window.FTS;
  const { clamp, angDiff } = FTS.M;
  const TAU = FTS.TAU;
  const A = FTS.Anatomy;
  const UP = -Math.PI / 2, DOWN = Math.PI / 2;

  // preferred angular regions per feature (centre, half-width) — y grows downward
  const REGION = {
    eyes: [[UP, 1.5]],
    mouth: [[DOWN, 1.1]],
    horn: [[UP, 1.25]],
    leg: [[DOWN, 0.95]],
    arm: [[0.15, 0.7], [Math.PI - 0.15, 0.7]],
    tendril: [[DOWN, 1.5], [0, 0.6], [Math.PI, 0.6]],
    claws: [[0.6, 0.6], [Math.PI - 0.6, 0.6], [DOWN, 0.8]],
    fur: [[UP, 1.3]],
    // v12 · legend forms
    antenna: [[UP, 0.55]],
    neck: [[UP - 0.75, 0.6], [UP + 0.75, 0.6]],
    fin: [[UP, 1.0], [0, 0.5], [Math.PI, 0.5]],
    wing: [[UP - 0.85, 0.5], [UP + 0.85, 0.5]],
    roots: [[DOWN, 1.0]],
    leaves: [[UP, 1.3]],
    drape: [[UP, 1.2], [0.2, 0.5], [Math.PI - 0.2, 0.5]],
    wraith: [[DOWN, 1.1], [0, 0.7], [Math.PI, 0.7]],
    flame: [[UP, 1.2]],
    lights: [[UP, 1.5]],
    particles: [[UP, 1.4]],
  };

  function inRegion(type, a) {
    const regs = REGION[type] || [[0, Math.PI]];
    let best = 0;
    for (const [c, w] of regs) best = Math.max(best, 1 - Math.min(1, Math.abs(angDiff(a, c)) / w));
    return best;                                      // 0 outside → 1 at the centre
  }

  // rough footprint of a surface part (local units), so new parts do not land on top of old ones
  const DEF_SCALE = { eyes: 1.3, mouth: 1.3 };
  function sizeOf(type, f, key) {
    const rigs = FTS.App && FTS.App.lastRigs;
    if (f && !f.hidden && rigs && rigs.has(f.id)) {         // measured footprint, at its target scale
      const r = A.featureBounds(rigs.get(f.id)).r;
      return r * (f.scaleT / Math.max(0.05, f.scale || f.scaleT));
    }
    const sc = f ? (f.scaleT || 1) : (DEF_SCALE[type] || 1);
    const k = key === 'eye-irregular' || (f && f.key === 'eye-irregular') ? 0.2 : 0.15;
    return (type === 'eyes' ? k : type === 'mouth' ? 0.19 : 0.1) * sc;
  }

  function place(c, key, rng) {
    const it = A.ITEMS[key];
    const type = it.type;
    const r = rng || Math.random;
    const surface = A.SURFACE.has(type) || A.isPatchy(it);

    // claws grow from the end of a limb that has none yet
    if (type === 'claws') {
      const limbs = c.features.filter((f) => (f.type === 'arm' || f.type === 'leg' || f.type === 'tendril') && !f.removing);
      const taken = new Set(c.features.filter((f) => f.type === 'claws' && f.target).map((f) => f.target));
      const free = limbs.filter((f) => !taken.has(f.id));
      const pickFrom = free.length ? free : null;
      if (pickFrom) {
        const t = pickFrom[Math.floor(r() * pickFrom.length)];
        return { angle: t.angle, depth: t.depth, extra: { target: t.id, side: t.side || 1 } };
      }
    }

    // sample candidates and score them: region fit + distance from other parts
    const others = c.features.filter((f) => !f.removing);
    let best = null, bs = -Infinity;
    const NC = surface ? 220 : 64;
    for (let i = 0; i < NC; i++) {
      const a = surface ? r() * TAU : (i / 64) * TAU + r() * 0.08;
      const fit = inRegion(type, a);
      if (fit <= 0) continue;
      const rr = c.radiusAt(a);
      let depth, x, y;
      if (surface) {
        depth = 0.08 + Math.sqrt(r()) * 0.7;
        if (type === 'mouth') depth = 0.25 + r() * 0.45;
        x = Math.cos(a) * rr * depth; y = Math.sin(a) * rr * depth;
      } else {
        depth = type === 'fur' ? 0.95 : 0.9;
        x = Math.cos(a) * rr; y = Math.sin(a) * rr;
      }
      let sep = 3;
      const myR = sizeOf(type, null, key);
      for (const f of others) {
        const fa = f.angleT != null ? f.angleT : f.angle, fd = f.depthT != null ? f.depthT : f.depth;
        const fr = c.radiusAt(fa) * fd;
        const fx = Math.cos(fa) * fr, fy = Math.sin(fa) * fr;
        let d = Math.hypot(fx - x, fy - y) - (surface && A.SURFACE.has(f.type) ? sizeOf(f.type, f) + myR : 0);
        if (A.SURFACE.has(f.type) !== surface) d += 0.25;      // surface and contour parts mix more freely
        if (f.type === type) d *= 0.8;                         // keep the same kind apart
        sep = Math.min(sep, d);
      }
      // horns prefer where the silhouette bulges outward
      const bulge = (type === 'horn' || type === 'fur') ? (rr - 1) * 0.6 : 0;
      const score = surface
        ? fit * 0.7 + clamp(sep, -0.6, 0.35) * 4 + r() * 0.15       // surface: never stack if there is room
        : fit * 0.9 + Math.min(sep, 1.2) * 1.4 + bulge + r() * 0.25;
      if (score > bs) { bs = score; best = { angle: a, depth, sep, myR }; }
    }
    if (!best) best = { angle: UP, depth: surface ? 0.4 : 0.9 };
    const extra = {};
    // a crowded body: the new part comes in smaller rather than on top of the others
    if (surface && best.sep != null && best.sep < 0 && DEF_SCALE[type]) {
      extra.scale = Math.max(0.7, DEF_SCALE[type] * (best.myR + best.sep) / best.myR);
    }
    const outward = Math.cos(best.angle) < 0 ? 1 : -1;
    if (type === 'horn' || type === 'claws' || type === 'tail' || type === 'neck' || type === 'fin' || type === 'wraith') extra.side = Math.cos(best.angle) < 0 ? -1 : 1;
    else if (type === 'leg' || type === 'arm') extra.side = outward;
    return { angle: best.angle, depth: best.depth, extra };
  }

  // where on screen-local coordinates a feature will sit (for the fly-in)
  function anchorPoint(c, p) {
    const rr = c.radiusAt(p.angle) * p.depth;
    return { x: Math.cos(p.angle) * rr, y: Math.sin(p.angle) * rr };
  }

  FTS.Attach = { place, anchorPoint, REGION };
})();

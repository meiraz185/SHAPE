/* ==========================================================================
   FEAR TAKES SHAPE — creature.js
   The persistent creature data model and its geometry.
   One instance travels through all five stages; every stage edits it.

   Local space: the body is centred at (0,0); 1 unit ≈ mean body radius.
   ========================================================================== */
(function () {
  'use strict';
  const FTS = window.FTS;
  const { lerp, clamp, damp, wrapAngle, angDiff, dampAngle, gauss } = FTS.M;
  const TAU = FTS.TAU;

  const N = 128;      // outline resolution
  const SECT = 32;    // exploration sectors around the perimeter
  const LIMITS = { eye: 9, tendril: 14, texture: 8, nodule: 16 };

  class Creature {
    constructor(seed) {
      this.seed = seed != null ? seed >>> 0 : Math.floor(Math.random() * 4294967295) >>> 0;
      this.noise = new FTS.Noise3(this.seed);
      this.rng = FTS.mulberry32(this.seed ^ 0x9e3779b9);
      this.createdAt = Date.now();
      this.base = new Float32Array(N).fill(1);
      this.deform = new Float32Array(N);
      this.deformV = new Float32Array(N);
      this.deformT = new Float32Array(N);
      this.exposure = new Float32Array(SECT);
      this.visits = new Uint16Array(SECT);
      this.features = [];
      this.captured = false;
      this.name = '';
      this.snapshots = {};
      this.metrics = {
        holdAttempts: 0, earlyReleases: 0, perceptionTime: 0,
        speedSum: 0, speedSamples: 0, fastMoves: 0,
        discoveryTime: 0, dwellEvents: 0, drags: 0, circles: 0, revisits: 0,
        manipulation: 0, stretches: 0, duplications: 0, swells: 0,
        presenceTime: 0, defends: 0, retreats: 0, investigations: 0, breaths: 0,
      };
      this._r = new Float32Array(N);
      this.computeRadii();
    }

    /* ---------- outline ---------- */
    computeRadii(mod) {
      const r = this._r, feats = this.features;
      for (let i = 0; i < N; i++) {
        const th = (i / N) * TAU;
        let v = this.base[i] + this.deform[i];
        for (let k = 0; k < feats.length; k++) {
          const f = feats[k];
          if (f.type === 'nodule' && f.kind === 'bump') {
            v += f.size * f.scale * f.grow * gauss(angDiff(th, f.angle), f.width);
          }
        }
        if (mod) v = mod(i, th, v);
        r[i] = v < 0.22 ? 0.22 : v;
      }
      return r;
    }
    radiusAt(th) {
      const x = (wrapAngle(th) / TAU) * N;
      const i0 = Math.floor(x) % N, i1 = (i0 + 1) % N;
      return lerp(this._r[i0], this._r[i1], x - Math.floor(x));
    }
    rimPoint(th, k = 1) {
      const r = this.radiusAt(th) * k;
      return { x: Math.cos(th) * r, y: Math.sin(th) * r };
    }
    normalAngle(th) {
      const d = 0.06;
      const a = this.rimPoint(th - d), b = this.rimPoint(th + d);
      const tx = b.x - a.x, ty = b.y - a.y;
      let nx = ty, ny = -tx;
      if (nx * Math.cos(th) + ny * Math.sin(th) < 0) { nx = -nx; ny = -ny; }
      return Math.atan2(ny, nx);
    }
    featurePos(f) {
      const r = this.radiusAt(f.angle) * f.depth;
      return { x: Math.cos(f.angle) * r, y: Math.sin(f.angle) * r };
    }

    /* ---------- limbs ---------- */
    tendrilSpine(f, anim, t = 0) {
      const bend = f.bend + (f.rot || 0) + (anim ? anim.bend || 0 : 0);
      const curl = f.curl + (anim ? anim.curl || 0 : 0);
      const lenMul = (anim && anim.len ? anim.len : 1) * (f.len || 1);
      const L = Math.max(0.04, f.length * f.scale * (0.15 + 0.85 * f.grow) * lenMul);
      const n = 18, step = L / n;
      const inset = 0.86;
      const r0 = this.radiusAt(f.angle) * inset;
      let x = Math.cos(f.angle) * r0, y = Math.sin(f.angle) * r0;
      let dir = this.normalAngle(f.angle) + bend;
      const w0 = f.width * Math.sqrt(f.scale) * (0.55 + 0.45 * f.grow);
      const pts = [];
      const nz = this.noise;
      const hookBoost = f.tip === 'hook' ? 2.4 : 0;
      for (let k = 0; k <= n; k++) {
        const u = k / n;
        let w = w0 * Math.pow(1 - u, 0.85) + w0 * 0.04;
        if (k < 3) w *= 1 + (3 - k) * 0.32;                 // organic fillet into the body
        if (f.tip === 'bulb' && u > 0.78) w += w0 * 0.55 * Math.sin(((u - 0.78) / 0.22) * Math.PI);
        pts.push({ x, y, w, dir });
        const wig = nz.noise(u * 2.2 + (f.seed % 97), t * 0.35, f.seed % 13) * f.wave;
        dir += (curl * (0.35 + u) + wig * 1.6 + (u > 0.7 ? hookBoost * (u - 0.7) * 3 : 0)) * step;
        x += Math.cos(dir) * step;
        y += Math.sin(dir) * step;
      }
      return pts;
    }

    /* ---------- feature lifecycle ---------- */
    count(type) { let c = 0; for (const f of this.features) if (f.type === type) c++; return c; }
    add(f) { this.features.push(f); return f; }
    nearest(type, x, y, maxD) {
      let best = null, bd = maxD;
      for (const f of this.features) {
        if (f.type !== type) continue;
        const p = this.featurePos(f);
        const d = Math.hypot(p.x - x, p.y - y);
        if (d < bd) { bd = d; best = f; }
      }
      return best;
    }

    update(dt, opts = {}) {
      dt = Math.min(dt, 1 / 30);
      // soft-body springs on the outline
      const k = opts.stiff || 70, c = opts.dampC || 9;
      for (let i = 0; i < N; i++) {
        const a = (this.deformT[i] - this.deform[i]) * k - this.deformV[i] * c;
        this.deformV[i] += a * dt;
        this.deform[i] += this.deformV[i] * dt;
      }
      for (const f of this.features) {
        f.grow = damp(f.grow, 1, 1.6, dt);
        f.scale = damp(f.scale, f.scaleT, 7, dt);
        f.angle = wrapAngle(dampAngle(f.angle, f.angleT, 8, dt));
        f.depth = damp(f.depth, f.depthT, 8, dt);
        if (f.rotT != null) f.rot = damp(f.rot, f.rotT, 9, dt);
        if (f.lenT != null) f.len = damp(f.len, f.lenT, 7, dt);
        if (f.type === 'tendril') {
          f.length = damp(f.length, f.lengthT, 5, dt);
          f.bend = damp(f.bend, f.bendT, 6, dt);
        }
      }
      this.computeRadii();
    }

    /* smooth neighbouring deformation targets to keep tissue continuous */
    relaxTargets(strength = 0.25) {
      const t = this.deformT, tmp = new Float32Array(N);
      for (let i = 0; i < N; i++) {
        tmp[i] = (t[(i + N - 1) % N] + t[i] * 2 + t[(i + 1) % N]) / 4;
      }
      for (let i = 0; i < N; i++) t[i] = lerp(t[i], tmp[i], strength);
    }
    clampTargets() {
      for (let i = 0; i < N; i++) {
        let total = this.base[i] + this.deformT[i];
        // soft limits: tissue resists as it approaches its extremes
        if (total > 1.7) total = 1.7 + 0.85 * Math.tanh((total - 1.7) / 0.85);
        if (total < 0.45) total = 0.45 - 0.13 * Math.tanh((0.45 - total) / 0.13);
        this.deformT[i] = total - this.base[i];
      }
    }

    /* ---------- hit testing (local coords) ---------- */
    contains(x, y, k = 1) {
      return Math.hypot(x, y) < this.radiusAt(Math.atan2(y, x)) * k;
    }

    /* ---------- extents ---------- */
    _extent(anim, rot, k, t, bodyPad, partPad) {
      let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
      const cr = Math.cos(rot), sr = Math.sin(rot);
      const acc = (x, y, pad) => {
        const X = (x * cr - y * sr) * k, Y = (x * sr + y * cr) * k, P = pad * k;
        if (X - P < x0) x0 = X - P; if (X + P > x1) x1 = X + P;
        if (Y - P < y0) y0 = Y - P; if (Y + P > y1) y1 = Y + P;
      };
      for (let i = 0; i < N; i += 2) {
        const th = (i / N) * TAU;
        acc(Math.cos(th) * this._r[i], Math.sin(th) * this._r[i], 0.02 + bodyPad);
      }
      const rigs = FTS.Anatomy.buildAll(this, anim, t);
      FTS.Anatomy.extentInto(rigs, (x, y, w) => acc(x * (1 + partPad), y * (1 + partPad), w + partPad * 0.5));
      for (const f of this.features) {
        if (f.type === 'nodule' && f.kind === 'bristle') {
          const a = f.angle, r = this.radiusAt(a) + f.size * f.scale * f.grow * 1.15;
          acc(Math.cos(a) * r, Math.sin(a) * r, 0.02);
        }
      }
      return { x0, y0, x1, y1, w: x1 - x0, h: y1 - y0, cx: (x0 + x1) / 2, cy: (y0 + y1) / 2 };
    }
    bounds(anim, t = 0) { this.computeRadii(); return this._extent(anim, 0, 1, t, 0, 0); }

    /* Exact extent of the current pose (after rotation and scale k),
       relative to the creature centre, in px. Includes every part. */
    poseExtent(anim, rot, k, t = 0) { return this._extent(anim, rot, k, t, 0, 0); }

    /* Envelope of every pose the behaviour system can produce (limb swings,
       curls, jaw, fur sway, breathing, stretch events, small rotations),
       in local units relative to the centre. Used to size the jar. */
    poseEnvelope() {
      const saved = this.features.map((f) => [f, f.grow, f.scale, f.len, f.angle, f.depth, f.rot, f.length, f.bend]);
      for (const f of this.features) {
        f.grow = 1; f.scale = f.scaleT; if (f.lenT != null) f.len = f.lenT; f.angle = f.angleT; f.depth = f.depthT;
        if (f.rotT != null) f.rot = f.rotT;
        if (f.type === 'tendril') { f.length = f.lengthT; f.bend = f.bendT; }
      }
      this.computeRadii();
      const configs = [
        { bend: 0, curl: 0, len: 1, knee: 0, jaw: 0, sway: 0 },
        { bend: 0.8, curl: 0.9, len: 1.15, knee: 0.4, jaw: 0.55, sway: 0.4 },
        { bend: -0.8, curl: -0.9, len: 1.15, knee: -0.4, jaw: 0.55, sway: -0.4 },
        { bend: 0.4, curl: -0.6, len: 1.1, knee: 0.3, jaw: 0.3, sway: 0.2 },
        { bend: -0.4, curl: 0.6, len: 1.1, knee: -0.3, jaw: 0.3, sway: -0.2 },
      ];
      let U = null;
      for (const cfg of configs) {
        const anim = { get: () => cfg };
        for (const rot of [-0.16, 0, 0.16]) for (const t of [0, 9.7]) {
          const e = this._extent(anim, rot, 1, t, 0.22, 0.05);
          U = U ? { x0: Math.min(U.x0, e.x0), y0: Math.min(U.y0, e.y0), x1: Math.max(U.x1, e.x1), y1: Math.max(U.y1, e.y1) } : e;
        }
      }
      for (const [f, g, sc, ln, an, dp, ro, lg, bd] of saved) { f.grow = g; f.scale = sc; f.len = ln; f.angle = an; f.depth = dp; f.rot = ro; f.length = lg; f.bend = bd; }
      this.computeRadii();
      U.w = U.x1 - U.x0; U.h = U.y1 - U.y0; U.cx = (U.x0 + U.x1) / 2; U.cy = (U.y0 + U.y1) / 2;
      U.reach = Math.max(-U.x0, U.x1, -U.y0, U.y1);
      return U;
    }
    maxExtent() { return this.poseEnvelope().reach; }

    /* ---------- persistence ---------- */
    toJSON() {
      const round = (a) => Array.from(a, (v) => Math.round(v * 1000) / 1000);
      const feats = this.features.map((f) => {
        const o = {};
        for (const k in f) o[k] = typeof f[k] === 'number' ? Math.round(f[k] * 1000) / 1000 : f[k];
        o.grow = 1; o.scale = o.scaleT; o.angle = o.angleT; o.depth = o.depthT;
        if (o.type === 'tendril') { o.length = o.lengthT; o.bend = o.bendT; }
        if (o.rotT != null) o.rot = o.rotT;
        if (o.lenT != null) o.len = o.lenT;
        return o;
      });
      return {
        v: 2, seed: this.seed, createdAt: this.createdAt, captured: this.captured,
        name: this.name, base: round(this.base), deformT: round(this.deformT),
        exposure: round(this.exposure), visits: Array.from(this.visits),
        features: feats, metrics: this.metrics, snapshots: this.snapshots,
      };
    }
    static fromJSON(o) {
      const c = new Creature(o.seed);
      c.createdAt = o.createdAt; c.captured = !!o.captured; c.name = o.name || '';
      c.base.set(o.base); c.deformT.set(o.deformT); c.deform.set(o.deformT);
      c.exposure.set(o.exposure); c.visits.set(o.visits || []);
      c.features = o.features || [];
      Object.assign(c.metrics, o.metrics || {});
      c.snapshots = o.snapshots || {};
      for (let i = 0; i < c.features.length; i++) c.rng();
      c.computeRadii();
      return c;
    }
  }

  Creature.N = N;
  Creature.SECT = SECT;
  Creature.LIMITS = LIMITS;
  FTS.Creature = Creature;
})();

/* ==========================================================================
   FEAR TAKES SHAPE — universe.js  (v12)
   THE LIVING UNIVERSE — every imagined creature, alive, in one dark,
   seemingly endless space.

   · World: a 9000 × 6000 plane that wraps on itself (endless, never shown
     twice at once: the zoom range keeps the visible field smaller than it).
   · 2.5D: each creature has a depth d (0.42 far … 1.18 near). Depth sets its
     size, its parallax and how much of it the fog lets through.
   · Families: loose clusters — the eight legends and the unclassified
     originals — each with its own abstract atmosphere, never a container.
   · Rendering: far and small creatures are drawn from cached sprites
     (built progressively, a few milliseconds per frame) and animated by
     transform; the few largest on screen, the focused one and a new arrival
     are drawn live, with breathing, blinking and moving appendages.
     Anything off screen is skipped.
   · Navigation: drag (with inertia), wheel / pinch zoom toward the cursor,
     cursor parallax, hover, click to approach; arrows, +/− and Esc too.
   ========================================================================== */
(function () {
  'use strict';
  const FTS = window.FTS;
  const { clamp, damp, lerp } = FTS.M;
  const TAU = FTS.TAU;
  const R = FTS.Render;
  const $ = (id) => document.getElementById(id);
  const ease = (x) => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
  const easeIO = (x) => { x = clamp(x, 0, 1); return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; };

  const SZ = 300;                                  // on-screen diameter of a creature at zoom 1, depth 1
  const ZMIN = 0.42, ZMAX = 2.4, ZDEF = 0.74;
  const DMIN = 0.42, DMAX = 1.18;
  const pd = (d) => 0.55 + 0.45 * d;               // parallax / projection factor of a depth
  const BUCKETS = [96, 160, 256, 400, 640];
  const LIVE_MAX = 4, LIVE_PX = 150;

  function hash(str) {
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
    return h >>> 0;
  }
  function esc(t) { return String(t).replace(/[&<>"]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch])); }

  // sprites survive between visits to the universe (keyed by record id)
  const SPRITES = new Map();

  /* ---------------- families ---------------- */
  // a loose, jittered arrangement; the unclassified originals in the middle
  const CELLS = { yeti: [0, 0], nessie: [1, 0], kraken: [2, 0], leshy: [0, 1], unclassified: [1, 1], yuki: [2, 1], bigfoot: [0, 2], mothman: [1, 2], wisp: [2, 2] };
  function familyCenters(WW, WH) {
    const out = {};
    for (const id in CELLS) {
      const r = FTS.mulberry32(hash(id));
      const [cx, cy] = CELLS[id];
      out[id] = { x: (cx + 0.5) * WW / 3 + (r() - 0.5) * WW * 0.12, y: (cy + 0.5) * WH / 3 + (r() - 0.5) * WH * 0.12 };
    }
    return out;
  }

  /* ---------------- the leshy growth texture (made once) ---------------- */
  let GROWTH = null;
  function growthTexture() {
    if (GROWTH) return GROWTH;
    const s = 512, cv = document.createElement('canvas'); cv.width = cv.height = s;
    const g = cv.getContext('2d'), r = FTS.mulberry32(77);
    g.lineCap = 'round';
    const branch = (x, y, a, len, w, depth) => {
      if (depth > 6 || len < 4) return;
      const x2 = x + Math.cos(a) * len, y2 = y + Math.sin(a) * len;
      g.strokeStyle = `rgba(200,198,184,${0.5 - depth * 0.06})`; g.lineWidth = w;
      g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo((x + x2) / 2 + (r() - 0.5) * len * 0.4, (y + y2) / 2 + (r() - 0.5) * len * 0.4, x2, y2); g.stroke();
      const n = r() < 0.6 ? 2 : 3;
      for (let i = 0; i < n; i++) branch(x2, y2, a + (r() - 0.5) * 1.3, len * (0.62 + r() * 0.2), w * 0.7, depth + 1);
    };
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * TAU + r() * 0.4;
      branch(s / 2 + Math.cos(a) * 30, s / 2 + Math.sin(a) * 30, a, 60 + r() * 40, 2.2, 0);
    }
    const gr = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
    gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(0.7, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,0,0,1)');
    g.globalCompositeOperation = 'destination-out'; g.fillStyle = gr; g.fillRect(0, 0, s, s);
    GROWTH = cv;
    return cv;
  }

  const U = {
    id: 13,

    /* ================= lifecycle ================= */
    enter(app) {
      this.app = app;
      this.t = 0;
      this.entries = []; this.ready = false;
      const sz = (FTS.CONFIG && FTS.CONFIG.universeSize) || { w: 9000, h: 6000 };
      this.WW = sz.w; this.WH = sz.h;
      this.fam = familyCenters(this.WW, this.WH);
      this.cam = { x: this.fam.unclassified.x, y: this.fam.unclassified.y, z: ZDEF, vx: 0, vy: 0 };
      this.tgt = null;                              // camera target while approaching / arriving
      this.hover = null; this.focus = null; this.hoverA = 0;
      this.drag = null; this.par = { x: 0, y: 0 };
      this.eyes = []; this.eyeT = 3;                 // mothman's distant eyes
      this.queue = [];
      this.control = true;
      this.arrival = null;
      app.cursor('grab');
      FTS.audio.setMood('universe');
      FTS.UI.primary(null); FTS.UI.left([]);
      this.bind(app);
      const rec = app.arrival; app.arrival = null;
      const demos = FTS.Archive.demos();
      FTS.Archive.list().then((stored) => {
        if (FTS.App.stage !== this.id) return;
        const all = demos.concat(stored);
        if (rec && !all.some((r) => r.id === rec.id)) all.push(rec);
        this.build(all);
        if (rec) this.arrive(rec); else this.giveControl();
        this.ready = true;
      }).catch((err) => { console.error(err); this.build(demos); this.giveControl(); this.ready = true; });
    },
    giveControl() {
      const app = this.app;
      this.control = true;
      FTS.UI.primary('imagine', () => app.go(FTS.STAGE.LEGENDS));
      FTS.UI.left(this.focus ? [{ icon: 'leave', fn: () => this.unfocus() }] : []);
    },
    exit(app) {
      this.unbind();
      $('uInfo').classList.remove('on');
      $('uArrive').classList.remove('on');
      this.entries = []; this.hover = null; this.focus = null; this.queue = [];
    },
    relayout() {},

    /* ================= population ================= */
    build(records) {
      const placed = [];
      // stable order, so everyone keeps their place across visits
      records = records.slice().sort((a, b) => (a.createdAt < b.createdAt ? -1 : a.createdAt > b.createdAt ? 1 : a.id < b.id ? -1 : 1));
      for (const rec of records) {
        let c;
        try { c = FTS.Creature.fromJSON(rec.creature); } catch (err) { console.warn('creature skipped', rec.id, err); continue; }
        const fam = this.fam[rec.family] ? rec.family : 'unclassified';
        const e = this.entity(rec, c, fam);
        this.place(e, placed);
        placed.push(e);
      }
      this.entries = placed;
      // nearest first: sprites are built in the order they will be seen
      this.queue = placed.slice();
    },
    entity(rec, c, fam) {
      const h = hash(rec.id), r = FTS.mulberry32(h);
      c.computeRadii();
      const env = c.poseEnvelope();
      const anim = rec.anim || {};
      const e = {
        rec, c, fam, h, env,
        d: DMIN + r() * (DMAX - DMIN),
        k: 0.86 + r() * 0.3,                       // individual size
        ph: anim.phase != null ? anim.phase : r() * TAU,
        tempo: clamp(anim.tempo || 1, 0.55, 1.75),
        amp: clamp(anim.amplitude || 1, 0.5, 1.7),
        fade: 0, live: 0, wantLive: false, hov: 0,
        blinkAt: 2 + r() * 5, blink: 0,
        title: FTS.Archive.title(rec),
      };
      // its own, slightly irregular rhythm for every moving part
      const self = this;
      const cache = new Map();
      e.anim = {
        get(id) {
          let o = cache.get(id);
          if (!o) { o = { seed: (hash(String(id)) % 1000) / 159 }; cache.set(id, o); }
          const t = self.t * e.tempo + e.ph, s = o.seed, a = e.amp;
          o.bend = Math.sin(t * 0.8 + s) * 0.22 * a;
          o.curl = Math.sin(t * 0.55 + s * 1.7) * 0.25 * a;
          o.knee = Math.sin(t * 0.7 + s * 0.6) * 0.12 * a;
          o.sway = Math.sin(t * 0.9 + s * 2.1) * 0.35 * a;
          o.jaw = Math.pow(Math.max(0, Math.sin(t * 0.27 + s)), 10) * 0.6;
          o.len = 1 + Math.sin(t * 0.6 + s) * 0.04;
          return o;
        },
      };
      return e;
    },
    // a free spot in its family's loose cluster
    place(e, placed) {
      const F = this.fam[e.fam], r = FTS.mulberry32(e.h ^ 0x51ed);
      let best = null, bestScore = -Infinity;
      for (let k = 0; k < 40; k++) {
        const a = r() * TAU, rad = Math.sqrt(r()) * (e.fam === 'unclassified' ? 700 : 600);
        const x = F.x + Math.cos(a) * rad * 1.25, y = F.y + Math.sin(a) * rad * 0.85;
        let dmin = Infinity;
        for (const o of placed) {
          if (Math.abs(o.d - e.d) > 0.35) continue;          // far apart in depth: may overlap on screen
          const dd = Math.hypot(this.rel(o.x - x, this.WW), this.rel(o.y - y, this.WH)) / (SZ * (o.k * o.d + e.k * e.d) * 0.5);
          dmin = Math.min(dmin, dd);
        }
        const score = Math.min(dmin, 1.6) - rad / 4000;
        if (score > bestScore) { bestScore = score; best = { x, y }; }
        if (dmin > 1.6) break;
      }
      e.x = this.wrap(best.x, this.WW); e.y = this.wrap(best.y, this.WH);
    },
    wrap(v, size) { return ((v % size) + size) % size; },
    rel(v, size) { return ((((v + size / 2) % size) + size) % size) - size / 2; },

    /* ================= projection ================= */
    project(x, y, d) {
      const app = this.app, z = this.cam.z, p = pd(d);
      const sx = app.W / 2 + this.rel(x - this.cam.x, this.WW) * z * p - this.par.x * (d - 0.75) * 70;
      const sy = app.H / 2 + this.rel(y - this.cam.y, this.WH) * z * p - this.par.y * (d - 0.75) * 50;
      return { x: sx, y: sy };
    },
    diameter(e) { return SZ * this.cam.z * e.d * e.k; },

    /* ================= arrival (the contribution transition) ================= */
    arrive(rec) {
      const e = this.entries.find((o) => o.rec.id === rec.id);
      if (!e) { this.giveControl(); return; }
      const F = this.fam[e.fam];
      e.d = 1; e.k = 1;
      // it begins alone, outside its family, at the centre of the view
      const dir = FTS.mulberry32(e.h)() * TAU;
      const P0 = { x: this.wrap(F.x + Math.cos(dir) * 1500, this.WW), y: this.wrap(F.y + Math.sin(dir) * 1100, this.WH) };
      const zFill = clamp((this.app.H * 0.56) / (SZ * e.d * e.k), ZMIN, ZMAX * 1.4);
      this.arrival = { e, t: 0, P0, slot: { x: e.x, y: e.y }, F, z0: zFill, named: false };
      e.x = P0.x; e.y = P0.y;
      this.cam.x = P0.x; this.cam.y = P0.y; this.cam.z = zFill; this.cam.vx = this.cam.vy = 0;
      this.control = false;
      e.fade = 1;
      const box = $('uArrive');
      box.innerHTML = `<p class="ua-title">${esc(e.title)}</p>`;
    },
    updateArrival(dt) {
      const A = this.arrival; if (!A) return;
      const red = this.app.reduced;
      A.t += dt * (red ? 2.2 : 1);
      const t = A.t, e = A.e;
      // 0–2.2 s alone and breathing · 2.2–6 s the camera pulls back as the others appear by depth
      // 3.4–7 s it drifts into its family · 5.2 s the name · ~7 s control returns
      const pull = easeIO((t - 2.2) / 3.8);
      const move = easeIO((t - 2.3) / 4.1);           // moves with the camera, settling a little later
      this.cam.z = Math.exp(lerp(Math.log(A.z0), Math.log(ZDEF), pull));
      // the camera settles between the family's heart and the newcomer's place in it
      const ex = A.P0.x + lerp(this.rel(A.F.x - A.P0.x, this.WW), this.rel(A.slot.x - A.P0.x, this.WW), 0.6);
      const ey = A.P0.y + lerp(this.rel(A.F.y - A.P0.y, this.WH), this.rel(A.slot.y - A.P0.y, this.WH), 0.6);
      const cx = lerp(A.P0.x, ex, pull), cy = lerp(A.P0.y, ey, pull);
      this.cam.x = this.wrap(cx, this.WW); this.cam.y = this.wrap(cy, this.WH);
      e.x = this.wrap(lerp(A.P0.x, A.P0.x + this.rel(A.slot.x - A.P0.x, this.WW), move), this.WW);
      e.y = this.wrap(lerp(A.P0.y, A.P0.y + this.rel(A.slot.y - A.P0.y, this.WH), move), this.WH);
      A.reveal = clamp((t - 2.4) / 3.4, 0, 1);    // how far into the depth the others have appeared
      if (t > 5.2 && !A.named) { A.named = true; $('uArrive').classList.add('on'); FTS.audio.named(); }
      if (t > 8.6) $('uArrive').classList.remove('on');
      if (t > 7 && !this.control) this.giveControl();
      if (t > 9.5) this.arrival = null;
    },

    /* ================= input ================= */
    bind(app) {
      const ptr = app.ptr;
      ptr.on('down', (p) => {
        if (!this.control) return;
        this.drag = { x: p.x, y: p.y, sx: p.x, sy: p.y, moved: 0, t: performance.now() };
        this.cam.vx = this.cam.vy = 0;
        this.tgt = null;
      });
      ptr.on('move', (p) => {
        const d = this.drag;
        if (!d) return;
        const dx = p.x - d.x, dy = p.y - d.y;
        d.x = p.x; d.y = p.y; d.moved += Math.abs(dx) + Math.abs(dy);
        if (d.moved > 6) {
          app.cursor('grabbing');
          const k = this.cam.z * pd(0.9);
          this.cam.x = this.wrap(this.cam.x - dx / k, this.WW); this.cam.y = this.wrap(this.cam.y - dy / k, this.WH);
          const now = performance.now(), dtm = Math.max(8, now - d.t) / 1000; d.t = now;
          this.cam.vx = lerp(this.cam.vx, -dx / k / dtm, 0.5); this.cam.vy = lerp(this.cam.vy, -dy / k / dtm, 0.5);
          if (this.focus) this.unfocus(true);
        }
      });
      ptr.on('up', (p) => {
        const d = this.drag; this.drag = null;
        app.cursor(this.hover ? 'pointer' : 'grab');
        if (!d || p.cancelled) return;
        if (d.moved <= 6) {
          this.cam.vx = this.cam.vy = 0;
          if (this.hover) this.approach(this.hover); else if (this.focus) this.unfocus();
        } else if (performance.now() - d.t > 90) { this.cam.vx = this.cam.vy = 0; }   // held still before release: no throw
      });
      ptr.on('wheel', (w) => { if (this.control) this.zoomAt(w.x, w.y, Math.exp(-w.delta * 0.0013)); });
      ptr.on('pinchstart', () => { this.pinch0 = this.cam.z; this.drag = null; });
      ptr.on('pinch', (q) => { if (this.control && this.pinch0) this.zoomAt(q.x, q.y, (this.pinch0 * q.ratio) / this.cam.z); });
      ptr.on('pinchend', () => { this.pinch0 = null; });
      this.keys = (e) => {
        if (!this.control || e.target.closest && e.target.closest('input')) return;
        const step = 260 / this.cam.z;
        if (e.key === 'Escape' && this.focus) this.unfocus();
        else if (e.key === 'ArrowLeft') this.nudge(-step, 0);
        else if (e.key === 'ArrowRight') this.nudge(step, 0);
        else if (e.key === 'ArrowUp') this.nudge(0, -step);
        else if (e.key === 'ArrowDown') this.nudge(0, step);
        else if (e.key === '+' || e.key === '=') this.zoomAt(app.W / 2, app.H / 2, 1.25);
        else if (e.key === '-' || e.key === '_') this.zoomAt(app.W / 2, app.H / 2, 0.8);
        else return;
        e.preventDefault();
      };
      window.addEventListener('keydown', this.keys);
      this.infoClick = (e) => {
        const b = e.target.closest('[data-legend]');
        if (b) { const box = $('uInfo').querySelector('.ui-legend'); const on = box.classList.toggle('on'); b.setAttribute('aria-expanded', String(on)); }
      };
      $('uInfo').addEventListener('click', this.infoClick);
    },
    unbind() {
      window.removeEventListener('keydown', this.keys);
      $('uInfo').removeEventListener('click', this.infoClick);
    },
    nudge(dx, dy) { this.tgt = null; this.cam.vx = dx * 2.2; this.cam.vy = dy * 2.2; },
    zoomAt(x, y, f) {
      const app = this.app, z0 = this.cam.z, z1 = clamp(z0 * f, ZMIN, ZMAX);
      if (z1 === z0) return;
      // keep the point under the cursor where it is
      const k = pd(0.9);
      const wx = (x - app.W / 2) / (z0 * k), wy = (y - app.H / 2) / (z0 * k);
      this.cam.x = this.wrap(this.cam.x + wx - wx * z0 / z1, this.WW);
      this.cam.y = this.wrap(this.cam.y + wy - wy * z0 / z1, this.WH);
      this.cam.z = z1;
      this.tgt = null;
      if (this.focus && z1 < z0 * 0.92) this.unfocus(true);
    },
    // approaching a creature: the camera comes close; what it is appears beside it
    approach(e) {
      const app = this.app, mobile = app.W < 760;
      const z = clamp((app.H * (mobile ? 0.36 : 0.5)) / (SZ * e.d * e.k), ZMIN, ZMAX);
      const off = mobile ? 0 : (app.W * 0.12) / (z * pd(e.d));
      const offY = mobile ? (app.H * 0.12) / (z * pd(e.d)) : 0;
      this.tgt = { x: e.x + off, y: e.y + offY, z };
      this.cam.vx = this.cam.vy = 0;
      this.focus = e;
      this.showInfo(e);
      FTS.audio.breath(0.4, e.tempo);
      FTS.UI.left([{ icon: 'leave', fn: () => this.unfocus() }]);
    },
    unfocus(keepCamera) {
      if (!this.focus) return;
      this.focus = null;
      $('uInfo').classList.remove('on');
      FTS.UI.left([]);
      if (!keepCamera && this.tgt) this.tgt = { x: this.tgt.x, y: this.tgt.y, z: Math.min(this.cam.z, ZDEF * 1.1) };
    },
    showInfo(e) {
      const rec = e.rec, L = rec.legend && FTS.LEGEND[rec.legend];
      const lines = [];
      if (L) lines.push(`<p class="ui-line">${esc(L.name)} <span class="ui-dim">· ${esc(L.origin)}</span></p>`);
      else lines.push(`<p class="ui-line">Unclassified <span class="ui-dim">· imagined without a legend</span></p>`);
      if (rec.demo) lines.push(`<p class="ui-note">${esc(FTS.COPY.universe.demo)}</p>`);
      else {
        if (rec.creator) lines.push(`<p class="ui-line ui-dim">imagined by ${esc(rec.creator)}</p>`);
        const dt = new Date(rec.createdAt);
        if (!isNaN(dt)) lines.push(`<p class="ui-line ui-dim">${esc(dt.toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' }))}</p>`);
        lines.push(`<p class="ui-note">${esc(FTS.COPY.universe.local)}</p>`);
      }
      const legend = L ? `<button class="ui-more" type="button" data-legend aria-expanded="false">the legend</button><div class="ui-legend">${FTS.legendHTML(L)}</div>` : '';
      const box = $('uInfo');
      box.innerHTML = `<p class="ui-title">${esc(e.title)}</p>${lines.join('')}${legend}`;
      box.classList.remove('on'); void box.offsetWidth; box.classList.add('on');
    },

    /* ================= frame ================= */
    update(app, dt) {
      this.t += dt;
      const red = app.reduced;
      // cursor parallax (gentle, eased)
      const p = app.ptr;
      const px = p.present && this.control ? (p.x / app.W - 0.5) : 0, py = p.present && this.control ? (p.y / app.H - 0.5) : 0;
      this.par.x = damp(this.par.x, px * (red ? 0.3 : 1), 2.5, dt); this.par.y = damp(this.par.y, py * (red ? 0.3 : 1), 2.5, dt);
      if (this.arrival) this.updateArrival(dt);
      else {
        if (this.tgt) {
          const T = this.tgt;
          this.cam.x = this.wrap(this.cam.x + this.rel(T.x - this.cam.x, this.WW) * (1 - Math.exp(-3 * dt)), this.WW);
          this.cam.y = this.wrap(this.cam.y + this.rel(T.y - this.cam.y, this.WH) * (1 - Math.exp(-3 * dt)), this.WH);
          this.cam.z = Math.exp(damp(Math.log(this.cam.z), Math.log(T.z), 3, dt));
          if (!this.focus && Math.abs(this.cam.z - T.z) < 0.002) this.tgt = null;
        } else if (!this.drag) {
          // inertia after a throw
          this.cam.x = this.wrap(this.cam.x + this.cam.vx * dt, this.WW); this.cam.y = this.wrap(this.cam.y + this.cam.vy * dt, this.WH);
          const f = Math.exp(-2.6 * dt); this.cam.vx *= f; this.cam.vy *= f;
          // a barely perceptible drift, so the universe is never quite still
          if (!red) { this.cam.x = this.wrap(this.cam.x + Math.sin(this.t * 0.05) * 3 * dt, this.WW); this.cam.y = this.wrap(this.cam.y + Math.cos(this.t * 0.04) * 2 * dt, this.WH); }
        }
      }
      // hover: the nearest creature (front-most) under the cursor
      let hov = this.drag && this.drag.moved <= 6 ? this.hover : null;    // a press keeps what it pressed
      if (this.control && p.present && !this.drag) {
        let bestD = -1;
        for (const e of this.entries) {
          if (!e.vis || e.fade < 0.3) continue;
          const D = e.D * (1 + 0.05 * e.hov);
          if (Math.hypot(p.x - e.sx, p.y - e.sy) < D * 0.4 && e.d > bestD) { bestD = e.d; hov = e; }
        }
      }
      if (hov !== this.hover) {
        this.hover = hov;
        if (hov && hov !== this.focus) FTS.audio.click(0.12);
        if (!this.drag) app.cursor(hov ? 'pointer' : 'grab');
      }
      if (hov) { this.hoverLast = hov; }
      this.hoverA = damp(this.hoverA, hov && hov !== this.focus ? 1 : 0, hov ? 6 : 4, dt);
      // mothman: now and then, far away, a pair of red eyes
      this.eyeT -= dt;
      if (this.eyeT <= 0 && !red) {
        this.eyeT = 5 + Math.random() * 7;
        const F = this.fam.mothman, a = Math.random() * TAU, r = 300 + Math.random() * 900;
        this.eyes.push({ x: F.x + Math.cos(a) * r, y: F.y + Math.sin(a) * r * 0.7, d: 0.3 + Math.random() * 0.2, t: 0, life: 2.6 + Math.random() * 1.6, s: 0.7 + Math.random() * 0.6 });
      }
      for (const ey of this.eyes) ey.t += dt;
      this.eyes = this.eyes.filter((ey) => ey.t < ey.life);
      this.layoutEntries(dt);
      this.buildSprites();
    },
    // screen placement, visibility, fade-in, live/sprite choice
    layoutEntries(dt) {
      const app = this.app, W = app.W, H = app.H, A = this.arrival;
      const live = [];
      for (const e of this.entries) {
        const s = this.project(e.x, e.y, e.d);
        e.sx = s.x; e.sy = s.y; e.D = this.diameter(e);
        const m = e.D * 0.75;
        e.vis = e.sx > -m && e.sx < W + m && e.sy > -m && e.sy < H + m;
        let want = 1;
        if (A) want = e === A.e ? 1 : clamp((A.reveal - (1 - (e.d - DMIN) / (DMAX - DMIN)) * 0.7) / 0.3, 0, 1);   // near first, then deeper
        const ready = SPRITES.has(e.rec.id) || e.wantLive;
        e.fade = damp(e.fade, ready ? want : 0, 2.2, dt);
        e.hov = damp(e.hov, e === this.hover || e === this.focus ? 1 : 0, 5, dt);
        if (e.vis && e.D > LIVE_PX) live.push(e);
        // blinking (live ones show it)
        if (this.t > e.blinkAt) { e.blink = 1; e.blinkAt = this.t + 2.5 + ((e.h + Math.floor(this.t)) % 600) / 100; }
        e.blink = Math.max(0, e.blink - dt * 5.5);
      }
      live.sort((a, b) => b.D - a.D);
      const set = new Set(live.slice(0, LIVE_MAX));
      if (this.focus) set.add(this.focus);
      if (A) set.add(A.e);
      for (const e of this.entries) {
        e.wantLive = set.has(e) && e.vis;
        e.live = damp(e.live, e.wantLive ? 1 : 0, 3.5, dt);
      }
    },
    // progressive sprite building: nearest-visible first, a few milliseconds per frame
    buildSprites() {
      const t0 = performance.now();
      const dpr = Math.min(1.5, window.devicePixelRatio || 1);
      const need = (e) => { const px = Math.min(640, e.D * 1.15 * dpr); return BUCKETS.find((b) => b >= px * 0.85) || 640; };
      const cand = this.entries.filter((e) => e.vis || (Math.abs(e.sx - this.app.W / 2) < this.app.W * 1.4 && Math.abs(e.sy - this.app.H / 2) < this.app.H * 1.4));
      cand.sort((a, b) => Math.hypot(a.sx - this.app.W / 2, a.sy - this.app.H / 2) - Math.hypot(b.sx - this.app.W / 2, b.sy - this.app.H / 2));
      for (const e of cand) {
        if (performance.now() - t0 > 7) break;
        const have = SPRITES.get(e.rec.id), b = need(e);
        if (have && have.px >= b) continue;
        if (have && !e.vis) continue;               // upgrade only what is seen
        SPRITES.set(e.rec.id, this.sprite(e, b));
      }
    },
    sprite(e, px) {
      const cv = document.createElement('canvas');
      cv.width = cv.height = px;
      const ctx = cv.getContext('2d');
      const S = px / (2 * e.env.reach * 1.12);
      R.drawCreature(ctx, e.c, {
        x: px / 2 - e.env.cx * S, y: px / 2 - e.env.cy * S, S, t: e.ph, shadow: false, ambiguity: false, crisp: 1,
        anim: e.anim, eyeOpen: () => 0.85, look: () => ({ x: 0, y: 0.1 }), dilation: () => 1,
      });
      return { cv, px, S };
    },

    /* ================= drawing ================= */
    draw(app, ctx) {
      const W = app.W, H = app.H, t = this.t;
      ctx.fillStyle = '#060606'; ctx.fillRect(0, 0, W, H);
      this.drawFog(ctx, W, H, t);
      if (!this.ready) return;
      const A = this.arrival;
      const world = A ? clamp(A.reveal * 1.6, 0, 1) : 1;      // atmospheres arrive with the others
      if (world > 0) this.drawAtmospheres(ctx, W, H, t, world, 'under');
      const order = this.entries.filter((e) => e.vis && e.fade > 0.01).sort((a, b) => a.d - b.d);
      for (const e of order) this.drawEntry(ctx, e, t);
      if (world > 0) this.drawAtmospheres(ctx, W, H, t, world, 'over');
      this.drawLabel(ctx);
    },
    drawFog(ctx, W, H, t) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 6; i++) {
        const dep = 0.35 + (i % 3) * 0.25;
        // fog belongs to the world: it moves with the camera at its own (far) depth
        const wx = (i * 1531) % this.WW, wy = (i * 977) % this.WH;
        const s = this.project(wx + Math.sin(t * 0.02 + i) * 400, wy + Math.cos(t * 0.017 + i * 2) * 300, dep);
        const r = Math.max(W, H) * (0.45 + 0.15 * (i % 2)) * this.cam.z / ZDEF;
        if (s.x < -r || s.x > W + r || s.y < -r || s.y > H + r) continue;
        const g = ctx.createRadialGradient(s.x, s.y, 0, s.x, s.y, r);
        g.addColorStop(0, `rgba(140,137,130,${0.03 * dep})`); g.addColorStop(1, 'rgba(140,137,130,0)');
        ctx.fillStyle = g; ctx.fillRect(Math.max(0, s.x - r), Math.max(0, s.y - r), Math.min(W, 2 * r), Math.min(H, 2 * r));
      }
      ctx.restore();
    },
    // abstract family atmospheres, never containers
    drawAtmospheres(ctx, W, H, t, k, layer) {
      const z = this.cam.z;
      for (const id in this.fam) {
        if (id === 'unclassified') continue;
        const L = FTS.LEGEND[id], F = this.fam[id];
        const c = this.project(F.x, F.y, 0.75);
        const Rs = 1250 * z * pd(0.75);
        if (c.x < -Rs || c.x > W + Rs || c.y < -Rs || c.y > H + Rs) continue;
        ctx.save();
        if (layer === 'under') {
          // the family's name, very faint and far away
          ctx.globalAlpha = 0.05 * k;
          const fs = Math.max(26, 150 * z);
          ctx.font = `400 ${fs}px "IM Fell English SC", Georgia, serif`;
          if ('letterSpacing' in ctx) ctx.letterSpacing = `${(fs * 0.3).toFixed(0)}px`;
          ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#e6e1d6';
          const n = this.project(F.x, F.y - 260, 0.45);
          ctx.fillText(L.name.toUpperCase(), n.x, n.y);
          ctx.globalAlpha = 1;
        }
        const air = L.air;
        if (layer === 'under') {
          if (air === 'deep') this.blob(ctx, c.x, c.y + Rs * 0.1, Rs * 1.1, `rgba(0,0,0,${0.62 * k})`);
          else if (air === 'shadow') {
            this.blob(ctx, c.x, c.y, Rs, `rgba(0,0,0,${0.5 * k})`);
            // tall, soft shadows like trunks at the edge of sight
            for (let i = 0; i < 5; i++) {
              const x = c.x + (i - 2) * Rs * 0.42 + Math.sin(i * 7.1) * Rs * 0.1, w = Rs * (0.06 + (i % 2) * 0.035);
              ctx.save(); ctx.translate(x, c.y + Math.sin(i * 3.3) * Rs * 0.15); ctx.scale(w / Rs, 1.05);
              this.blob(ctx, 0, 0, Rs, `rgba(0,0,0,${0.4 * k})`);
              ctx.restore();
            }
          } else if (air === 'cold') {
            ctx.globalCompositeOperation = 'lighter';
            for (let i = 0; i < 5; i++) {
              const a = i * 1.3 + t * 0.03, r = Rs * (0.3 + 0.12 * i);
              this.blob(ctx, c.x + Math.cos(a) * r, c.y + Math.sin(a * 0.8) * r * 0.5, Rs * 0.55, `rgba(176,184,190,${0.03 * k})`);
            }
          } else if (air === 'water') {
            ctx.lineWidth = 1;
            for (let j = 0; j < 16; j++) {
              const y = c.y + (j - 8) * Rs * 0.085;
              const fall = 1 - Math.abs(j - 8) / 8.5;
              ctx.strokeStyle = `rgba(190,196,194,${0.05 * fall * k})`;
              ctx.beginPath();
              for (let i = 0; i <= 40; i++) {
                const u = i / 40, x = c.x - Rs + u * Rs * 2;
                const yy = y + Math.sin(u * 9 + t * 0.6 + j) * Rs * 0.012 + Math.sin(u * 3.1 - t * 0.3 + j * 0.7) * Rs * 0.02;
                if (i) ctx.lineTo(x, yy); else ctx.moveTo(x, yy);
              }
              ctx.stroke();
            }
          } else if (air === 'growth') {
            const tex = growthTexture(), s = Rs * 2.2;
            ctx.globalAlpha = 0.07 * k;
            ctx.translate(c.x, c.y); ctx.rotate(Math.sin(t * 0.01) * 0.05);
            ctx.drawImage(tex, -s / 2, -s / 2, s, s);
          }
        } else {
          if (air === 'snow') {
            ctx.globalCompositeOperation = 'lighter';
            const r = FTS.mulberry32(91);
            for (let i = 0; i < 70; i++) {
              const ox = (r() - 0.5) * 2, sp = 0.02 + r() * 0.03, ph = r();
              const u = (ph + t * sp) % 1;
              const x = c.x + ox * Rs + Math.sin(t * 0.4 + i) * Rs * 0.02, y = c.y - Rs + u * Rs * 2;
              const fall = Math.max(0, 1 - Math.hypot(x - c.x, y - c.y) / Rs) * Math.sin(u * Math.PI);
              ctx.fillStyle = `rgba(230,232,232,${0.35 * fall * k})`;
              ctx.beginPath(); ctx.arc(x, y, (0.6 + r() * 1.3) * Math.max(0.6, z), 0, TAU); ctx.fill();
            }
          } else if (air === 'lights') {
            ctx.globalCompositeOperation = 'lighter';
            const r = FTS.mulberry32(37);
            for (let i = 0; i < 7; i++) {
              const a = r() * TAU, rr = Rs * (0.2 + r() * 0.6), sp = 0.04 + r() * 0.05;
              const x = c.x + Math.cos(a + t * sp) * rr, y = c.y + Math.sin(a * 1.3 + t * sp * 0.7) * rr * 0.6;
              const pulse = 0.6 + 0.4 * Math.sin(t * (0.7 + r()) + i * 2);
              const rad = (5 + r() * 6) * Math.max(0.7, z) * 2.2;
              this.blob(ctx, x, y, rad * 3, `rgba(226,232,222,${0.16 * pulse * k})`);
              this.blob(ctx, x, y, rad * 0.6, `rgba(244,246,238,${0.5 * pulse * k})`);
            }
          }
        }
        ctx.restore();
      }
      // mothman's eyes, only in the distance
      if (layer === 'under') {
        for (const ey of this.eyes) {
          const s = this.project(ey.x, ey.y, ey.d);
          if (s.x < -20 || s.x > W + 20 || s.y < -20 || s.y > H + 20) continue;
          const u = ey.t / ey.life, a = Math.sin(Math.PI * u) * (u > 0.8 ? 1 - (u - 0.8) / 0.2 * 0.3 : 1) * k;
          const gap = 7 * ey.s * Math.max(0.6, this.cam.z), rr = 1.6 * ey.s * Math.max(0.6, this.cam.z);
          ctx.save(); ctx.globalCompositeOperation = 'lighter';
          for (const sd of [-1, 1]) {
            this.blob(ctx, s.x + sd * gap, s.y, rr * 6, `rgba(150,20,12,${0.35 * a})`);
            this.blob(ctx, s.x + sd * gap, s.y, rr, `rgba(255,90,60,${0.9 * a})`);
          }
          ctx.restore();
        }
      }
    },
    blob(ctx, x, y, r, col) {
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, col); g.addColorStop(1, col.replace(/[\d.]+\)$/, '0)'));
      ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2);
    },
    drawEntry(ctx, e, t) {
      const red = this.app.reduced;
      const k = clamp((e.d - DMIN) / (DMAX - DMIN), 0, 1);
      const depthA = 0.5 + 0.5 * k;                       // the fog lets less of the far ones through
      const focusDim = this.focus && this.focus !== e ? 0.55 : 1;
      const alpha = e.fade * lerp(depthA, 1, e.hov) * focusDim;
      if (alpha < 0.01) return;
      const tt = t * e.tempo + e.ph;
      // floating and breathing (every creature on its own rhythm)
      const fl = red ? 0 : 1;
      const fy = Math.sin(tt * 0.33) * e.D * 0.022 * fl, fx = Math.sin(tt * 0.21 + 1.3) * e.D * 0.012 * fl;
      const br = 1 + Math.sin(tt * 1.05) * 0.012 * e.amp * fl;
      const rot = Math.sin(tt * 0.17) * 0.025 * fl;
      const D = e.D * (1 + 0.05 * e.hov);
      const x = e.sx + fx, y = e.sy + fy;
      const sp = SPRITES.get(e.rec.id);
      const liveA = e.live;
      if (sp && liveA < 0.999) {
        const S = D / (2 * e.env.reach), f = S / sp.S, dw = sp.px * f;
        ctx.save();
        ctx.globalAlpha = alpha * (1 - liveA);
        ctx.translate(x, y); ctx.rotate(rot); ctx.scale(1 / br, br);
        ctx.drawImage(sp.cv, -dw / 2, -dw / 2, dw, dw);
        ctx.restore();
      }
      if (liveA > 0.001) {
        const S = D / (2 * e.env.reach);
        const p = this.app.ptr;
        const look = () => ({ x: clamp((p.x - x) / 500, -1, 1) * 0.7, y: clamp((p.y - y) / 500, -1, 1) * 0.6 });
        const open = 0.9 * (1 - Math.sin(Math.PI * e.blink));
        const a = alpha * liveA;
        // translucent: draw it whole first, then fade the flat image (overlapping parts never show through)
        const flat = a < 0.985;
        let tctx = ctx, side = 0;
        if (flat) {
          side = Math.ceil(e.env.reach * 2.3 * S);
          const L = this.layer || (this.layer = document.createElement('canvas'));
          if (L.width < side || L.height < side) { L.width = L.height = Math.min(2048, Math.max(side, 256)); }
          tctx = L.getContext('2d');
          tctx.setTransform(1, 0, 0, 1, 0, 0); tctx.clearRect(0, 0, side + 2, side + 2);
          tctx.translate(side / 2, side / 2);
        } else { ctx.save(); ctx.translate(x, y); ctx.rotate(rot); }
        R.drawCreature(tctx, e.c, {
          x: -e.env.cx * S, y: -e.env.cy * S, S, t: tt, alpha: 1, shadow: false, ambiguity: false, crisp: 1,
          anim: e.anim, eyeOpen: () => open, look, dilation: () => 1,
          radiusMod: (i, th, v) => v * (1 + 0.014 * e.amp * fl * Math.sin(tt * 1.05 + i * 0.05) + 0.006 * fl * Math.sin(tt * 0.6 + th * 3)),
          glow: e === this.focus ? 0.4 : 0,
        });
        if (flat) {
          ctx.save(); ctx.globalAlpha = a; ctx.translate(x, y); ctx.rotate(rot);
          ctx.drawImage(this.layer, 0, 0, side, side, -side / 2, -side / 2, side, side);
        }
        ctx.restore();
      }
    },
    // the name and legend appear beneath the creature under the cursor
    drawLabel(ctx) {
      const e = this.hoverLast;
      if (!e || this.hoverA < 0.01 || !e.vis) return;
      const a = this.hoverA * e.fade;
      const rec = e.rec, L = rec.legend && FTS.LEGEND[rec.legend];
      const y = e.sy + e.D * 0.5 + 20;
      ctx.save();
      ctx.textAlign = 'center';
      ctx.globalAlpha = a;
      ctx.font = '400 19px "IM Fell English SC", Georgia, serif';
      if ('letterSpacing' in ctx) ctx.letterSpacing = '3.2px';
      ctx.fillStyle = 'rgba(234,229,219,0.92)';
      ctx.fillText(e.title.toUpperCase(), e.sx, y);
      ctx.font = 'italic 400 14px "IM Fell English", Georgia, serif';
      if ('letterSpacing' in ctx) ctx.letterSpacing = '0.6px';
      ctx.fillStyle = 'rgba(234,229,219,0.5)';
      const sub = rec.demo ? `${L ? L.name : 'unclassified'} · demonstration specimen` : L ? L.name : (rec.creator ? `imagined by ${rec.creator}` : 'unclassified');
      ctx.fillText(sub, e.sx, y + 22);
      ctx.restore();
    },
  };

  FTS.Universe = U;
})();

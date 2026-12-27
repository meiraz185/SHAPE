/* ==========================================================================
   FEAR TAKES SHAPE — selection.js  (v6)
   Stages 02–07: one anatomical category per screen.

   The illustrations float freely in the dark around the creature, at
   different sizes, in an asymmetric but stable composition (seeded per
   category, so it never rearranges while you work and is the same when you
   come back). There are no buttons: grab an illustration and drop it on the
   creature. It attaches where it was released and grows into the body.
   A drop outside the body sends it gently back. The source stays, so the
   same part can be dragged again and again.

   Everything already attached is edited directly by editor.js.
   ========================================================================== */
(function () {
  'use strict';
  const FTS = window.FTS;
  const { clamp, lerp, wrapAngle } = FTS.M;
  const TAU = FTS.TAU;
  const A = FTS.Anatomy;
  const $ = (id) => document.getElementById(id);
  const MAX_FEATURES = 44;

  // small deterministic RNG so each category always composes the same way
  function seeded(str) {
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
    return () => { h += 0x6d2b79f5; let t = h; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }
  // scale rhythm of the floating illustrations: one large, several medium, a few small
  const RHYTHM = [1.5, 1.18, 0.96, 0.82, 0.7, 1.04, 0.88, 1.1, 0.76, 0.92, 0.8, 1.0];
  // v12: while interpreting a legend, its relevant parts come first and a little larger
  const PRIORITY = [1.5, 1.34, 1.22, 1.12, 1.05];

  const Selection = {
    cat: null, pulses: [], items: null, drag: null,

    enter(app, cat) {
      this.app = app; this.cat = cat;
      this.pulses = []; this.drag = null;
      this.build();
    },
    exit() {
      this.cancelDrag(true);
      const box = $('options');
      box.querySelectorAll('.opt').forEach((o) => o.classList.remove('show'));
      const stale = box.innerHTML;
      setTimeout(() => { if (box.innerHTML === stale) box.innerHTML = ''; }, 600);
      this.items = null;
    },

    /* ---------------- composition ---------------- */
    // where the creature lives during these stages (camera fits it inside)
    zone() { return this.app.featureZone(); },
    compose(n, prio = 0) {
      const app = this.app, W = app.W, H = app.H, mobile = W < 760;
      const rnd = seeded(`${this.cat}|${prio}|${Math.round(W / 40)}|${Math.round(H / 40)}`);
      const crowd = n > 6 ? Math.sqrt(6 / n) * 1.04 : 1;        // more parts: each a little smaller
      const base = crowd * (mobile ? clamp(W * 0.17, 58, 80) : clamp(Math.min(H * 0.145, W * 0.092), 72, 138));
      const z = this.zone();
      const zx = (z.x1 - z.x0) / 2 + 26, zy = (z.y1 - z.y0) / 2 + 30, zcx = (z.x0 + z.x1) / 2, zcy = (z.y0 + z.y1) / 2;
      const inZone = (x, y, r) => {                     // rounded-rectangle (superellipse) exclusion
        const u = Math.abs(x - zcx) / (zx + r), v = Math.abs(y - zcy) / (zy + r);
        return Math.pow(u, 4) + Math.pow(v, 4) < 1;
      };
      const nav = app.navZones();
      const rest = (prio ? RHYTHM.filter((m) => m < 1.05) : RHYTHM).slice(0, n - prio);
      while (rest.length < n - prio) rest.push(0.8);
      // shuffle the rhythm so the largest is not always first
      for (let i = rest.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [rest[i], rest[j]] = [rest[j], rest[i]]; }
      const sizes = PRIORITY.slice(0, prio).concat(rest).map((m) => Math.max(mobile ? 46 : 58, base * m));
      const placed = [];
      const order = sizes.map((s, i) => i).sort((a, b) => sizes[b] - sizes[a]);
      const out = new Array(n);
      const margin = mobile ? 10 : 22;
      for (const i of order) {
        let s = sizes[i], best = null;
        for (let attempt = 0; attempt < 4 && !best; attempt++) {
          let bs = -Infinity;
          for (let k = 0; k < 420; k++) {
            const r = s / 2;
            const x = margin + r + rnd() * (W - 2 * margin - 2 * r);
            const y = margin + r + rnd() * (H - 2 * margin - 2 * r);
            if (inZone(x, y, r * 0.9)) continue;
            if (nav.some((q) => x + r > q.x0 && x - r < q.x1 && y + r > q.y0 && y - r < q.y1)) continue;
            let dmin = Infinity, bad = false;
            for (const p of placed) {
              const d = Math.hypot(p.x - x, p.y - y) - (p.s + s) / 2;
              if (d < 16) { bad = true; break; }
              dmin = Math.min(dmin, d);
            }
            if (bad) continue;
            const left = placed.filter((p) => p.x < W / 2).length, right = placed.length - left;
            const sideBias = (x < W / 2 ? right - left : left - right) * 14;          // neither side empty
            // each part gets its own preferred distance from the body: some hover close, some drift far
            const want = s * (0.25 + ((i * 0.618) % 1) * 1.6);
            const gapX = Math.abs(x - zcx) - zx, near = -Math.abs(gapX - want) * 0.3;
            const score = Math.min(dmin, s * 1.3) + sideBias + near + rnd() * s * 0.8;
            if (score > bs) { bs = score; best = { x, y, s }; }
          }
          if (!best) s *= 0.86;                         // not enough room: a little smaller
        }
        if (!best) best = { x: i % 2 ? W - margin - s / 2 : margin + s / 2, y: H * 0.3 + i * s * 0.6, s };
        placed.push(best); out[i] = best;
      }
      return out;
    },
    build() {
      const app = this.app;
      // interpreting a legend: its relevant parts first; nothing is ever withheld
      const L = app.legend && FTS.LEGEND[app.legend];
      const pr = L ? L.priority : [];
      const items = A.LIB[this.cat].slice().sort((a, b) => (pr.includes(a.key) ? pr.indexOf(a.key) : 99) - (pr.includes(b.key) ? pr.indexOf(b.key) : 99));
      this.prio = items.filter((it) => pr.includes(it.key)).length;
      const box = $('options');
      box.innerHTML = '';
      const pos = this.compose(items.length, this.prio);
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const rnd = seeded(this.cat + 'float');
      this.items = items.map((it, i) => {
        const p = pos[i];
        const el = document.createElement('div');
        el.className = 'opt';
        el.style.left = `${p.x}px`; el.style.top = `${p.y}px`;
        // a slow, uneven drift (paused while anything is being dragged)
        el.style.setProperty('--fd', `${(7 + rnd() * 6).toFixed(2)}s`);
        el.style.setProperty('--fdel', `${(-rnd() * 8).toFixed(2)}s`);
        el.style.setProperty('--fx', `${((rnd() - 0.5) * 6).toFixed(1)}px`);
        el.style.setProperty('--fy', `${((rnd() - 0.5) * 8).toFixed(1)}px`);
        const img = new Image();
        img.alt = ''; img.draggable = false;
        img.src = A.thumbnail(it.key, Math.round(p.s * 1.15 * dpr) / dpr);
        img.style.width = img.style.height = `${p.s}px`;
        img.setAttribute('role', 'button');
        img.setAttribute('tabindex', '0');
        img.setAttribute('aria-label', A.ITEMS[it.key].label);
        el.appendChild(img);
        img.addEventListener('pointerdown', (e) => this.startDrag(o, e));
        // keyboard: Enter attaches at the automatic point (accessibility only)
        img.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); this.placeAuto(it.key, o); } });
        box.appendChild(el);
        setTimeout(() => el.classList.add('show'), 120 + i * 110);
        const o = { it, el, img, p };
        return o;
      });
    },
    relayout() {
      if (!this.items) return;
      this.cancelDrag(true);
      const pos = this.compose(this.items.length, this.prio || 0);
      this.items.forEach((o, i) => {
        o.p = pos[i];
        o.el.style.left = `${pos[i].x}px`; o.el.style.top = `${pos[i].y}px`;
        o.img.style.width = o.img.style.height = `${pos[i].s}px`;
      });
    },

    /* ---------------- drag from the source ---------------- */
    startDrag(o, e) {
      if (this.drag || e.button > 0) return;             // one at a time: no duplicates
      e.preventDefault(); e.stopPropagation();
      FTS.audio.init();
      const c = this.app.creature;
      if (c.features.filter((f) => !f.removing).length >= MAX_FEATURES) { this.refuse(o); return; }
      const r = o.img.getBoundingClientRect();
      const ghost = o.img.cloneNode(false);
      ghost.className = 'opt-ghost'; ghost.removeAttribute('role'); ghost.removeAttribute('tabindex'); ghost.removeAttribute('aria-label');
      ghost.style.width = ghost.style.height = `${r.width}px`;
      document.body.appendChild(ghost);
      const d = this.drag = { o, ghost, id: e.pointerId, dx: e.clientX - (r.left + r.width / 2), dy: e.clientY - (r.top + r.height / 2), x: e.clientX, y: e.clientY, size: r.width, valid: false };
      d.dx *= 0.5; d.dy *= 0.5;                          // the part slides under the fingertip as it is lifted
      o.el.classList.add('lifted');
      document.documentElement.classList.add('dragging');
      this.placeGhost();
      this._mv = (ev) => { if (ev.pointerId !== d.id) return; d.x = ev.clientX; d.y = ev.clientY; this.placeGhost(); };
      this._up = (ev) => { if (ev.pointerId !== d.id) return; this.endDrag(); };
      this._cancel = (ev) => { if (ev.pointerId !== d.id) return; this.cancelDrag(false); };
      window.addEventListener('pointermove', this._mv);
      window.addEventListener('pointerup', this._up);
      window.addEventListener('pointercancel', this._cancel);
      FTS.audio.click(0.18);
    },
    dropPoint() {
      const d = this.drag;
      return { x: d.x - d.dx, y: d.y - d.dy };
    },
    placeGhost() {
      const d = this.drag; if (!d) return;
      const p = this.dropPoint();
      d.valid = this.validDrop(d.o.it.key, p.x, p.y);
      const s = d.valid ? 0.82 : 1;
      d.ghost.style.transform = `translate(${p.x - d.size / 2}px, ${p.y - d.size / 2}px) scale(${s})`;
      d.ghost.classList.toggle('valid', d.valid);
    },
    // eyes and mouths need the body; horns, limbs, claws and fur also take its outer contour
    validDrop(key, x, y) {
      const app = this.app, c = app.creature, type = A.ITEMS[key].type;
      const l = app.toLocal(x, y);
      if (type === 'eyes' || type === 'mouth') return c.contains(l.x, l.y, 1.0);
      if (type === 'claws') {
        if (this.limbNear(l)) return true;
        return c.contains(l.x, l.y, 1.35);
      }
      if (type === 'fur') return c.contains(l.x, l.y, 1.25);
      return c.contains(l.x, l.y, 1.45);
    },
    limbNear(l) {
      const app = this.app, rigs = app.lastRigs; if (!rigs) return null;
      let best = null, bd = 0.42;
      for (const g of app.creature.features) {
        if (!(A.LIMBLIKE ? A.LIMBLIKE.has(g.type) : (g.type === 'arm' || g.type === 'leg' || g.type === 'tendril')) || g.removing || !rigs.has(g.id)) continue;
        const t = A.limbTip(rigs.get(g.id)); if (!t) continue;
        const dd = Math.hypot(t.x - l.x, t.y - l.y);
        if (dd < bd) { bd = dd; best = g; }
      }
      return best;
    },
    endDrag() {
      const d = this.drag; if (!d) return;
      this.unbind();
      const p = this.dropPoint();
      if (this.validDrop(d.o.it.key, p.x, p.y)) {
        const f = this.placeAt(d.o.it.key, p.x, p.y);
        // the illustration sinks into the body as the attached part grows
        d.ghost.classList.add('sink');
        setTimeout(() => d.ghost.remove(), 360);
        if (f) FTS.Editor.selected = f;
      } else this.returnGhost(d);
      d.o.el.classList.remove('lifted');
      document.documentElement.classList.remove('dragging');
      this.drag = null;
    },
    returnGhost(d) {
      const r = d.o.img.getBoundingClientRect();
      d.ghost.classList.add('back');
      d.ghost.style.transform = `translate(${r.left}px, ${r.top}px) scale(1)`;
      setTimeout(() => d.ghost.remove(), this.app.reduced ? 60 : 520);
      FTS.audio.click(0.12);
    },
    cancelDrag(instant) {
      const d = this.drag; if (!d) return;
      this.unbind();
      if (instant) d.ghost.remove(); else this.returnGhost(d);
      d.o.el.classList.remove('lifted');
      document.documentElement.classList.remove('dragging');
      this.drag = null;
    },
    unbind() {
      window.removeEventListener('pointermove', this._mv);
      window.removeEventListener('pointerup', this._up);
      window.removeEventListener('pointercancel', this._cancel);
    },
    refuse(o) {
      o.el.classList.remove('refuse'); void o.el.offsetWidth; o.el.classList.add('refuse');
      FTS.audio.click(0.35);
    },

    /* ---------------- attaching ---------------- */
    // attach exactly where it was released
    placeAt(key, x, y) {
      const app = this.app, c = app.creature;
      const it = A.ITEMS[key], type = it.type;
      const l = app.toLocal(x, y);
      FTS.Editor.push();
      const probe = { type, variant: it.variant };
      const r = FTS.Editor.resolve(probe, l);
      const extra = {};
      if (type === 'claws') {
        const limb = this.limbNear(l);
        if (limb) { extra.target = limb.id; extra.side = limb.side || 1; }
      }
      if (type === 'horn' || type === 'claws' || type === 'tail' || type === 'neck' || type === 'fin' || type === 'wraith') extra.side = extra.side || (Math.cos(r.angle) < 0 ? -1 : 1);
      else if (type === 'leg' || type === 'arm') extra.side = Math.cos(r.angle) < 0 ? 1 : -1;
      const f = A.create(key, c.rng, wrapAngle(r.angle), r.depth, extra);
      if (extra.target) f.target = extra.target;
      if (extra.side) f.side = extra.side;
      f.addedAt = performance.now();
      c.add(f);
      c.metrics.placed = (c.metrics.placed || 0) + 1;
      this.pulses.push({ x, y, t: 0 });
      FTS.audio.spawn(type === 'eyes' ? 'eye' : type === 'fur' ? 'texture' : type === 'mouth' ? 'eye' : 'tendril');
      app.dirty = true;
      return f;
    },
    // keyboard path: automatic attachment point
    placeAuto(key, o) {
      const app = this.app, c = app.creature;
      if (c.features.filter((f) => !f.removing).length >= MAX_FEATURES) { this.refuse(o); return; }
      FTS.Editor.push();
      const pl = FTS.Attach.place(c, key);
      const f = A.create(key, c.rng, pl.angle, pl.depth, pl.extra);
      c.add(f);
      const s = app.toScreen(...Object.values(FTS.Attach.anchorPoint(c, f)));
      this.pulses.push({ x: s.x, y: s.y, t: 0 });
      FTS.audio.spawn('eye');
    },

    /* ---------------- per frame ---------------- */
    update(dt) {
      const app = this.app, c = app.creature;
      for (const q of this.pulses) q.t += dt;
      this.pulses = this.pulses.filter((q) => q.t < 1);
      const now = performance.now();
      const before = c.features.length;
      c.features = c.features.filter((f) => !(f.removing && now - f.removeAt > 450));
      if (c.features.length !== before) app.dirty = true;
    },
    drawOverlay(ctx) {
      for (const q of this.pulses) {
        ctx.strokeStyle = `rgba(235,231,221,${0.4 * (1 - q.t)})`; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.arc(q.x, q.y, 6 + q.t * 44, 0, TAU); ctx.stroke();
      }
    },
  };

  FTS.Selection = Selection;
})();

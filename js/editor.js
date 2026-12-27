/* ==========================================================================
   FEAR TAKES SHAPE — editor.js  (v6)
   Direct editing, available in every anatomical stage (02–07) for every
   attached part, whatever its category.

     drag the part itself      move it (no move tool)
     ⤡  beside it               resize — outward enlarges, inward reduces
     ↻  above it                rotate
     ×  at its corner           remove this one instance
   The three icons appear only for the hovered or selected part, as bare
   strokes with no background. Drag the body itself to pull its proportions;
   wheel / pinch resizes. Ctrl/Cmd+Z undoes, Delete removes the selected part.
   ========================================================================== */
(function () {
  'use strict';
  const FTS = window.FTS;
  const { clamp, angDiff, gauss, wrapAngle } = FTS.M;
  const TAU = FTS.TAU;
  const A = FTS.Anatomy;
  const N = FTS.Creature.N;

  // lucide "rotate-cw": an open circle sweeping clockwise into a clear arrowhead at the upper right
  const ROTATE_CW = [new Path2D('M21 12a9 9 0 1 1-9-9c2.52 0 4.93 1 6.74 2.74L21 8'), new Path2D('M21 3v5h-5')];

  const Editor = {
    hover: null, selected: null, drag: null,

    enter(app) {
      this.app = app; this.hover = null; this.selected = null; this.drag = null;
      if (!app.history) app.history = [];
      const p = app.ptr;
      p.on('down', (e) => this.down(e));
      p.on('move', () => this.move());
      p.on('up', () => this.up());
      p.on('wheel', (e) => this.wheel(e));
      p.on('pinchstart', () => { this.drag = null; this.push(); });
      p.on('pinch', (e) => { const f = this.selected || this.hover; if (f) f.scaleT = clamp(f.scaleT * clamp(e.ratio, 0.8, 1.25), 0.3, 3.5); });
      this._key = (e) => {
        if (document.activeElement && document.activeElement.tagName === 'INPUT') return;
        if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); this.undo(); }
        else if (e.key === 'Escape') this.selected = null;
        else if ((e.key === 'Delete' || e.key === 'Backspace') && this.selected) { e.preventDefault(); this.remove(this.selected); }
      };
      window.addEventListener('keydown', this._key);
    },
    exit() {
      window.removeEventListener('keydown', this._key);
      this.drag = null; this.selected = null; this.hover = null;
      if (this.app) { this.app.canvas.style.cursor = 'default'; FTS.audio.tension(0); }
    },

    /* ---------------- history ---------------- */
    push() {
      const c = this.app.creature, h = this.app.history;
      h.push(JSON.stringify({ f: c.features, d: Array.from(c.deformT) }));
      if (h.length > 60) h.shift();
      if (this.onHistory) this.onHistory();
    },
    undo() {
      const h = this.app.history; if (!h || !h.length) return;
      const s = JSON.parse(h.pop()), c = this.app.creature;
      const keep = new Map(c.features.map((f) => [f.id, f]));
      // restore targets; parts glide back rather than jump
      c.features = s.f.map((g) => { const f = keep.get(g.id); if (f) { Object.assign(f, { angleT: g.angleT, depthT: g.depthT, scaleT: g.scaleT, rotT: g.rotT, lenT: g.lenT, target: g.target, side: g.side }); return f; } return Object.assign(g, { grow: 1 }); });
      c.deformT.set(s.d);
      if (this.selected && !c.features.includes(this.selected)) this.selected = null;
      this.drag = null;
      FTS.audio.click(0.3);
      if (this.onHistory) this.onHistory();
    },

    /* ---------------- geometry ---------------- */
    current() { return this.drag && this.drag.f ? this.drag.f : this.hover || this.selected; },
    controls(f) {
      const app = this.app, rigs = app.lastRigs;
      if (!f || !rigs || !rigs.has(f.id)) return null;
      const b = A.featureBounds(rigs.get(f.id));
      const c = app.toScreen(b.cx, b.cy);
      const R = Math.max(18, b.r * app.k) + 8;
      const touch = app.ptr.kind === 'touch';
      const kr = touch ? 18 : 14;
      return {
        cx: c.x, cy: c.y, R, kr,
        rotate: { x: c.x, y: c.y - R - kr * 0.6 },
        resize: { x: c.x + R * 0.78, y: c.y + R * 0.78 },
        remove: { x: c.x + R * 0.78, y: c.y - R * 0.78 },
      };
    },
    controlAt(x, y) {
      for (const f of [this.hover, this.selected]) {
        const h = this.controls(f); if (!h) continue;
        for (const k of ['remove', 'rotate', 'resize']) if (Math.hypot(h[k].x - x, h[k].y - y) < h.kr + 5) return { k, h, f };
      }
      return null;
    },
    featureAt(x, y) {
      const app = this.app;
      if (!app.lastRigs) return null;
      const l = app.toLocal(x, y);
      const f = A.hit(app.creature, app.lastRigs, l.x, l.y, 0.05);
      return f && !f.removing ? f : null;
    },
    grabOffset(f, e) {
      const app = this.app, rigs = app.lastRigs;
      if (!rigs || !rigs.has(f.id)) return { x: 0, y: 0 };
      const l = app.toLocal(e.x, e.y);
      let ref;
      if (f.type === 'claws') { const b = A.featureBounds(rigs.get(f.id)); ref = { x: b.cx, y: b.cy }; }
      else ref = this.baseOf(f);
      return { x: l.x - ref.x, y: l.y - ref.y };
    },
    baseOf(f) {
      const c = this.app.creature, r = c.radiusAt(f.angle) * f.depth;
      return { x: Math.cos(f.angle) * r, y: Math.sin(f.angle) * r };
    },
    // where a moved feature attaches: surface parts stay on the body, contour parts on its edge
    resolve(f, l) {
      const c = this.app.creature;
      const pa = Math.atan2(l.y, l.x), q = Math.hypot(l.x, l.y) / c.radiusAt(pa);
      if (f.type === 'claws') {
        const rigs = this.app.lastRigs;
        let best = null, bd = 0.3;
        for (const g of c.features) {
          if (!(g.type === 'arm' || g.type === 'leg' || g.type === 'tendril') || !rigs.has(g.id)) continue;
          const t = A.limbTip(rigs.get(g.id)); if (!t) continue;
          const d = Math.hypot(t.x - l.x, t.y - l.y);
          if (d < bd) { bd = d; best = g; }
        }
        if (best) return { target: best.id, angle: best.angle, depth: best.depth };
        return { target: null, angle: pa, depth: 0.9 };
      }
      if (A.SURFACE.has(f.type) || A.isPatchy(f)) return { angle: pa, depth: clamp(q, 0, 0.82) };
      if (f.type === 'fur') return { angle: pa, depth: q < 0.6 ? clamp(q, 0.1, 0.6) : 0.95 };
      if (f.type === 'tendril') return { angle: pa, depth: 0.9 };
      return { angle: pa, depth: q < 0.62 ? clamp(q, 0.12, 0.62) : 0.9 };
    },

    remove(f) {
      if (!f || f.removing) return;
      this.push();
      const c = this.app.creature, now = performance.now();
      f.removing = true; f.scaleT = 0.02; f.removeAt = now;
      // claws that grew on this limb go with it
      for (const g of c.features) if (g.target === f.id) { g.removing = true; g.scaleT = 0.02; g.removeAt = now; }
      if (this.selected === f) this.selected = null;
      if (this.hover === f) this.hover = null;
      this.drag = null;
      FTS.audio.spawn('nodule');
    },

    /* ---------------- pointer ---------------- */
    down(e) {
      const app = this.app, c = app.creature;
      const ctl = this.controlAt(e.x, e.y);
      if (ctl && ctl.k === 'remove') { this.remove(ctl.f); this.hoverUpdate(); return; }
      if (ctl) {
        this.push();
        const { h, f } = ctl;
        this.selected = f;
        this.drag = { kind: ctl.k, f, h, rot0: f.rotT, sc0: f.scaleT, a0: Math.atan2(e.y - h.cy, e.x - h.cx), d0: Math.max(12, Math.hypot(e.x - h.cx, e.y - h.cy)), off: this.grabOffset(f, e) };
        app.canvas.style.cursor = ctl.k === 'resize' ? 'nwse-resize' : 'grabbing';
        return;
      }
      const f = this.featureAt(e.x, e.y);
      const l = app.toLocal(e.x, e.y);
      if (f) {
        this.selected = f;
        this.push();
        this.drag = { kind: 'move', f, moved: false, sl: l, off: this.grabOffset(f, e) };
        app.canvas.style.cursor = 'grabbing';
        return;
      }
      if (c.contains(l.x, l.y, 1.3)) {
        this.selected = null;
        this.push();
        this.drag = { kind: 'body', a: Math.atan2(l.y, l.x), r0: Math.max(0.15, Math.hypot(l.x, l.y)), start: Float32Array.from(c.deformT), last: 0 };
        app.canvas.style.cursor = 'grabbing';
        return;
      }
      this.selected = null;
    },
    move() {
      const app = this.app, c = app.creature, p = app.ptr;
      const l = app.toLocal(p.x, p.y);
      const d = this.drag;
      if (!d) { this.hoverUpdate(); return; }
      if (d.kind === 'move') {
        if (d.sl && !d.moved && Math.hypot(l.x - d.sl.x, l.y - d.sl.y) < 0.02) return;
        d.moved = true;
        // the part keeps its position relative to the pointer, wherever it was grabbed
        const o = d.off || { x: 0, y: 0 };
        const r = this.resolve(d.f, { x: l.x - o.x, y: l.y - o.y });
        d.f.angleT = wrapAngle(r.angle); d.f.depthT = r.depth;
        if ('target' in r) d.f.target = r.target;
      } else if (d.kind === 'resize') {
        const k = Math.hypot(p.x - d.h.cx, p.y - d.h.cy) / d.d0;
        d.f.scaleT = clamp(d.sc0 * k, 0.3, 3.5);
        FTS.audio.tension(clamp(Math.abs(k - 1), 0, 1) * 0.5);
      } else if (d.kind === 'rotate') {
        d.f.rotT = d.rot0 + angDiff(Math.atan2(p.y - d.h.cy, p.x - d.h.cx), d.a0);
      } else if (d.kind === 'body') {
        const delta = Math.hypot(l.x, l.y) - d.r0;
        for (let i = 0; i < N; i++) {
          const th = (i / N) * TAU;
          const wob = 1 + 0.3 * c.noise.noise(Math.cos(th) * 2.2 + d.a, Math.sin(th) * 2.2, 7.7);
          c.deformT[i] = d.start[i] + gauss(angDiff(th, d.a), 0.36) * delta * wob;
        }
        c.relaxTargets(0.2); c.clampTargets();
        c.metrics.manipulation += Math.abs(delta - d.last) * 0.6;
        d.last = delta;
        FTS.audio.tension(Math.min(1, Math.abs(delta) * 0.9));
      }
      c.metrics.manipulation += 0.01;
      app.dirty = true;
    },
    up() {
      const d = this.drag; this.drag = null;
      FTS.audio.tension(0);
      if (!d) return;
      if (d.kind === 'move' && !d.moved) this.app.history.pop();          // a click selects, it is not an edit
      else if (d.kind === 'body' && Math.abs(d.last) < 0.02) this.app.history.pop();
      else this.app.creature.metrics.stretches++;
      if (this.onHistory) this.onHistory();
      this.hoverUpdate();
    },
    hoverUpdate() {
      const app = this.app, p = app.ptr;
      const ctl = this.controlAt(p.x, p.y);
      if (ctl) { app.canvas.style.cursor = ctl.k === 'resize' ? 'nwse-resize' : 'pointer'; return; }
      const f = this.featureAt(p.x, p.y);
      if (f) { this.hover = f; app.canvas.style.cursor = 'grab'; return; }
      // keep the hovered feature's controls while the pointer travels toward them
      const h = this.controls(this.hover);
      if (!(h && Math.hypot(p.x - h.cx, p.y - h.cy) < h.R + h.kr * 2.5)) this.hover = null;
      const l = app.toLocal(p.x, p.y);
      app.canvas.style.cursor = app.creature.contains(l.x, l.y, 1.3) ? 'grab' : 'default';
    },
    wheel(e) {
      const f = this.featureAt(e.x, e.y) || this.selected;
      if (!f) return;
      if (!this._wheelT || performance.now() - this._wheelT > 600) this.push();
      this._wheelT = performance.now();
      f.scaleT = clamp(f.scaleT * Math.exp(-e.delta * 0.0009), 0.3, 3.5);
      this.hover = f;
    },

    /* ---------------- drawing ---------------- */
    featureAlpha() {
      const cur = this.current();
      return (f) => (cur && f.id !== cur.id ? 0.66 : 1);
    },
    drawOverlay(ctx) {
      const app = this.app;
      const d = this.drag;
      if (d && d.kind === 'body') {
        const rr = app.creature.radiusAt(d.a);
        const s = app.toScreen(Math.cos(d.a) * rr, Math.sin(d.a) * rr);
        ctx.save(); ctx.strokeStyle = 'rgba(235,231,221,0.25)'; ctx.setLineDash([2, 4]);
        ctx.beginPath(); ctx.moveTo(s.x, s.y); ctx.lineTo(app.ptr.x, app.ptr.y); ctx.stroke(); ctx.restore();
      }
      const f = this.current();
      const h = this.controls(f);
      if (!h) return;
      ctx.save();
      // bare thin strokes, no background: a dark halo keeps them legible over the body
      const knob = (p, k, draw) => {
        const active = d && d.kind === k;
        const hot = Math.hypot(app.ptr.x - p.x, app.ptr.y - p.y) < h.kr + 5;
        const r = h.kr * 0.66;
        ctx.lineCap = 'round'; ctx.lineJoin = 'round';
        ctx.strokeStyle = 'rgba(0,0,0,0.6)'; ctx.lineWidth = 3.4; draw(p.x, p.y, r);
        ctx.strokeStyle = `rgba(235,231,221,${active || hot ? 1 : 0.78})`; ctx.lineWidth = 1.3; draw(p.x, p.y, r);
      };
      const head = (x, y, a, s) => { ctx.beginPath(); ctx.moveTo(x + Math.cos(a + 2.5) * s, y + Math.sin(a + 2.5) * s); ctx.lineTo(x, y); ctx.lineTo(x + Math.cos(a - 2.5) * s, y + Math.sin(a - 2.5) * s); ctx.stroke(); };
      // ⤡ resize: diagonal double arrow
      knob(h.resize, 'resize', (x, y, r) => {
        const q = r * 0.85;
        ctx.beginPath(); ctx.moveTo(x - q, y - q); ctx.lineTo(x + q, y + q); ctx.stroke();
        head(x + q, y + q, Math.PI / 4, r * 0.55); head(x - q, y - q, -Math.PI * 0.75, r * 0.55);
      });
      // ↻ rotate: the standard RotateCw icon (clockwise), drawn from its 24×24 SVG path
      knob(h.rotate, 'rotate', (x, y, r) => {
        const s = (r * 2.15) / 24, lw = ctx.lineWidth;
        ctx.save();
        ctx.translate(x - 12 * s, y - 12 * s); ctx.scale(s, s);
        ctx.lineWidth = lw / s;
        ctx.stroke(ROTATE_CW[0]); ctx.stroke(ROTATE_CW[1]);
        ctx.restore();
      });
      // × remove
      knob(h.remove, 'remove', (x, y, r) => {
        const q = r * 0.6;
        ctx.beginPath(); ctx.moveTo(x - q, y - q); ctx.lineTo(x + q, y + q); ctx.moveTo(x + q, y - q); ctx.lineTo(x - q, y + q); ctx.stroke();
      });
      ctx.restore();
    },
  };

  FTS.Editor = Editor;
})();

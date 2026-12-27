/* ==========================================================================
   FEAR TAKES SHAPE — legend-space.js  (v12)
   After the first monster: the eight legends as floating names in a dark,
   deep space. No doors, cards or grid — names at different depths drift,
   answer the cursor with parallax and a slight avoidance, and brighten when
   approached. Choosing one brings its description forward; from there the
   visitor interprets the legend in the creation system.

   Also: LegendNote — the legend's name kept quietly at hand during creation
   (top left); hovering, focusing or pressing it shows the description again.
   ========================================================================== */
(function () {
  'use strict';
  const FTS = window.FTS;
  const { clamp, damp, lerp } = FTS.M;
  const TAU = FTS.TAU;
  const $ = (id) => document.getElementById(id);
  const ease = (x) => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };

  function esc(t) { return String(t).replace(/[&<>"]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch])); }
  // the two halves of every description, kept visibly apart
  function descriptionHTML(L) {
    return `<p class="lg-origin">${esc(L.origin)}</p>`
      + `<p class="lg-label">Legend</p><p class="lg-text">${esc(L.legend)}</p>`
      + `<p class="lg-label">What is known</p><p class="lg-known">${esc(L.known)}</p>`;
  }

  // an organic, uneven composition: names at several depths, never a grid
  const LAYOUT = [
    { id: 'yeti', x: 0.2, y: 0.24, d: 1.05 }, { id: 'nessie', x: 0.62, y: 0.17, d: 0.72 },
    { id: 'kraken', x: 0.8, y: 0.47, d: 1.12 }, { id: 'yuki', x: 0.36, y: 0.53, d: 0.66 },
    { id: 'mothman', x: 0.14, y: 0.74, d: 0.84 }, { id: 'leshy', x: 0.56, y: 0.81, d: 0.95 },
    { id: 'bigfoot', x: 0.47, y: 0.33, d: 0.58 }, { id: 'wisp', x: 0.82, y: 0.79, d: 0.7 },
  ];

  const Space = {
    id: 12,
    enter(app) {
      this.app = app; this.t = 0; this.sel = null; this.selT = 0; this.hover = null;
      this.fogSeed = Math.random() * 100;
      const box = $('legends');
      box.innerHTML = '';
      this.names = LAYOUT.map((p, i) => {
        const L = FTS.LEGEND[p.id];
        const b = document.createElement('button');
        b.className = 'lg';
        b.type = 'button';
        b.innerHTML = `<span class="lg-name">${esc(L.name)}</span><span class="lg-from">${esc(L.origin)}</span>`;
        b.setAttribute('aria-label', `${L.name} — ${L.origin}`);
        b.style.setProperty('--d', p.d.toFixed(2));
        box.appendChild(b);
        const o = { L, p, el: b, x: 0, y: 0, ox: 0, oy: 0, a: 0, h: 0, ph: i * 1.7 + Math.random(), born: 0.25 + i * 0.16 };
        b.addEventListener('pointerenter', () => { this.hover = o; });
        b.addEventListener('pointerleave', () => { if (this.hover === o) this.hover = null; });
        b.addEventListener('focus', () => { this.hover = o; });
        b.addEventListener('blur', () => { if (this.hover === o) this.hover = null; });
        b.addEventListener('click', () => { FTS.audio.init(); this.choose(o); });
        return o;
      });
      box.classList.add('on');
      $('legendRead').innerHTML = '';
      $('legendRead').classList.remove('on');
      this.keys = (e) => { if (e.key === 'Escape' && this.sel) this.unchoose(); };
      window.addEventListener('keydown', this.keys);
      this.idle();
      FTS.audio.setMood('legends');
      app.cursor('default');
      this.layout();
    },
    // with no legend chosen: the only way elsewhere is the universe itself
    idle() {
      const app = this.app;
      FTS.UI.primary(null);
      FTS.UI.left([{ icon: 'universe', fn: () => app.go(FTS.STAGE.UNIVERSE) }]);
    },
    choose(o) {
      if (this.sel === o || this.app.transitioning) return;
      this.sel = o; this.selT = 0;
      const read = $('legendRead');
      read.innerHTML = descriptionHTML(o.L);
      read.classList.remove('on'); void read.offsetWidth; read.classList.add('on');
      this.names.forEach((n) => n.el.classList.toggle('chosen', n === o));
      $('legends').classList.add('reading');
      FTS.audio.click(0.25);
      FTS.UI.left([{ icon: 'back', fn: () => this.unchoose() }]);
      FTS.UI.primary('next', () => this.app.beginCreation(o.L.id));
    },
    unchoose() {
      if (!this.sel) return;
      this.sel.el.classList.remove('chosen');
      this.sel = null;
      $('legends').classList.remove('reading');
      $('legendRead').classList.remove('on');
      this.idle();
    },
    layout() { this.W = this.app.W; this.H = this.app.H; },
    relayout() { this.layout(); },
    update(app, dt) {
      this.t += dt;
      this.selT += dt;
      const W = app.W, H = app.H, p = app.ptr;
      const mx = p.present ? (p.x - W / 2) / W : 0, my = p.present ? (p.y - H / 2) / H : 0;
      const red = app.reduced ? 0.25 : 1;
      const mobile = W < 760;
      for (const o of this.names) {
        const d = o.p.d;
        // a slow drift along its own path, and parallax: nearer names move more
        const fx = Math.sin(this.t * 0.11 + o.ph) * 18 + Math.sin(this.t * 0.067 + o.ph * 2.3) * 10;
        const fy = Math.cos(this.t * 0.09 + o.ph * 1.4) * 12;
        let x = o.p.x * W + (fx - mx * 60 * d) * red * d;
        let y = o.p.y * H + (fy - my * 40 * d) * red * d;
        if (mobile) { x = lerp(W / 2, x, 0.8); }
        // the names step slightly aside from an approaching cursor
        if (p.present && !this.sel) {
          const dx = x - p.x, dy = y - p.y, dist = Math.hypot(dx, dy);
          const push = Math.max(0, 1 - dist / 220) * 22 * red * (o === this.hover ? 0.2 : 1);
          if (dist > 1) { x += (dx / dist) * push; y += (dy / dist) * push; }
        }
        // reading: the chosen name settles above its description; the others recede
        if (this.sel === o) {
          const k = ease(this.selT / 0.9);
          x = lerp(x, mobile ? W / 2 : W * 0.29, k); y = lerp(y, mobile ? H * 0.2 : H * 0.36, k);
        }
        o.x = damp(o.x || x, x, 5, dt); o.y = damp(o.y || y, y, 5, dt);
        const born = ease((this.t - o.born) / 1.4);
        const base = 0.3 + 0.55 * clamp((d - 0.5) / 0.65, 0, 1);
        const want = this.sel ? (this.sel === o ? 1 : 0) : (o === this.hover ? 1 : this.hover ? base * 0.7 : base);
        o.a = damp(o.a, want * born, 4, dt);
        o.h = damp(o.h, o === this.hover || this.sel === o ? 1 : 0, 6, dt);
        const s = (0.62 + 0.5 * d) * (1 + 0.06 * o.h) * (this.sel === o ? 1.12 : 1);
        o.el.style.transform = `translate(${o.x.toFixed(1)}px, ${o.y.toFixed(1)}px) translate(-50%, -50%) scale(${s.toFixed(3)})`;
        o.el.style.opacity = o.a.toFixed(3);
        o.el.style.setProperty('--h', o.h.toFixed(3));
        o.el.style.pointerEvents = this.sel && this.sel !== o ? 'none' : '';
      }
    },
    draw(app, ctx) {
      const W = app.W, H = app.H, t = this.t;
      ctx.fillStyle = '#030303'; ctx.fillRect(0, 0, W, H);
      // restrained, slowly turning fog at two depths
      const p = app.ptr, mx = p.present ? (p.x / W - 0.5) : 0, my = p.present ? (p.y / H - 0.5) : 0;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 5; i++) {
        const dep = 0.4 + (i % 3) * 0.3;
        const x = W * (0.5 + 0.42 * Math.sin(t * 0.021 * (1 + i * 0.3) + i * 2.1 + this.fogSeed)) - mx * 50 * dep;
        const y = H * (0.5 + 0.36 * Math.cos(t * 0.017 * (1 + i * 0.2) + i * 1.3)) - my * 30 * dep;
        const r = Math.max(W, H) * (0.28 + 0.12 * (i % 2));
        const g = ctx.createRadialGradient(x, y, 0, x, y, r);
        g.addColorStop(0, `rgba(150,146,138,${0.028 * dep})`); g.addColorStop(1, 'rgba(150,146,138,0)');
        ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
      }
      ctx.restore();
      // a faint glow gathers around the name under attention
      const h = this.sel || this.hover;
      if (h && h.a > 0.05) {
        const g = ctx.createRadialGradient(h.x, h.y, 0, h.x, h.y, 260);
        g.addColorStop(0, `rgba(170,164,154,${0.05 * h.a})`); g.addColorStop(1, 'rgba(170,164,154,0)');
        ctx.fillStyle = g; ctx.fillRect(h.x - 260, h.y - 260, 520, 520);
      }
    },
    exit() {
      window.removeEventListener('keydown', this.keys);
      const box = $('legends');
      box.classList.remove('on', 'reading');
      $('legendRead').classList.remove('on');
      setTimeout(() => { if (FTS.App.stage !== this.id) { box.innerHTML = ''; $('legendRead').innerHTML = ''; } }, 700);
      this.names = []; this.hover = null; this.sel = null;
    },
  };

  /* ---------------- the legend, at hand during creation ---------------- */
  const Note = {
    show(id) {
      const mark = $('legendMark'), note = $('legendNote');
      if (!id) { mark.classList.remove('on'); note.classList.remove('on'); mark.setAttribute('aria-expanded', 'false'); return; }
      const L = FTS.LEGEND[id];
      if (this.id !== id) {
        this.id = id;
        const who = FTS.Archive.creator;
        const title = who ? `${who}’${/s$/i.test(who) ? '' : 's'} ${L.name}` : L.name;
        mark.innerHTML = `<span class="lm-title">${esc(title)}</span>`;
        mark.setAttribute('aria-label', `${title} — ${FTS.COPY.aria.legend}`);
        note.innerHTML = `<p class="lg-name-s">${esc(L.name)}</p>${descriptionHTML(L)}`;
      }
      mark.classList.add('on');
      if (!this.bound) {
        this.bound = true;
        const open = (v) => { note.classList.toggle('on', v); mark.setAttribute('aria-expanded', String(v)); };
        let pinned = false;
        mark.addEventListener('pointerenter', () => open(true));
        mark.addEventListener('pointerleave', () => { if (!pinned) open(false); });
        mark.addEventListener('focus', () => open(true));
        mark.addEventListener('blur', () => { pinned = false; open(false); });
        mark.addEventListener('click', () => { pinned = !pinned; open(pinned || mark.matches(':hover')); });
        window.addEventListener('keydown', (e) => { if (e.key === 'Escape') { pinned = false; open(false); } });
      }
    },
  };

  FTS.LegendSpace = Space;
  FTS.LegendNote = Note;
  FTS.legendHTML = descriptionHTML;
})();

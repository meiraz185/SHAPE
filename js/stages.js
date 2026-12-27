/* ==========================================================================
   FEAR TAKES SHAPE — stages.js  (v12)
   Stage manager, interface layout and the stages. The structure exists only
   here; nothing on screen counts or names the stages.

     01 SHAPE · 02 EYES · 03 TEETH · 04 HORNS · 05 LIMBS · 06 FORMS
     07 CLAWS · 08 FUR · 09 AURA
     10 NAMING ("What's my name?") · 11 CREATOR (asked once)
     12 LEGENDS (legend-space.js) · 13 UNIVERSE (universe.js)

   The first creature is an original monster: 01–11, then it joins the
   unclassified family and the legends appear. Every later creature is an
   interpretation of a legend: 01–09, then it is released into the universe
   as "<CREATOR>'S <LEGEND>". Nothing is ever lost (archive.js).
   Layout: a bare arrow bottom left (back) and bottom right (forward).
   ========================================================================== */
(function () {
  'use strict';
  const FTS = window.FTS;
  const { clamp, damp, lerp, angDiff, gauss } = FTS.M;
  const TAU = FTS.TAU;
  const R = FTS.Render;
  const N = FTS.Creature.N;
  const $ = (id) => document.getElementById(id);
  const ease = (x) => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
  const COPY = FTS.COPY;
  const ICONS = FTS.ICONS;
  // the enlarged capture crosshair (about twice the system one): bare thin strokes, no backing shape
  const CROSSHAIR = (() => {
    const l = 'M20 1.5V15M20 25v13.5M1.5 20H15M25 20h13.5';
    const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='40' height='40' viewBox='0 0 40 40'><path d='${l}' stroke='rgba(0,0,0,0.55)' stroke-width='3' stroke-linecap='round' fill='none'/><path d='${l}' stroke='%23ebe7dd' stroke-width='1.2' stroke-linecap='round' fill='none'/><path d='M20 18.6v2.8M18.6 20h2.8' stroke='%23ebe7dd' stroke-width='1' stroke-linecap='round'/></svg>`;
    return `url("data:image/svg+xml;utf8,${svg}") 20 20, crosshair`;
  })();

  /* =====================================================================
     Interface
     ===================================================================== */
  const UI = {
    _timers: {},
    later(key, ms, fn) { clearTimeout(this._timers[key]); this._timers[key] = setTimeout(fn, ms); },
    clear(...keys) { for (const k of keys) clearTimeout(this._timers[k]); },
    // v5: only the naming stage and the ending carry a heading; no instructions anywhere
    head(heading) {
      const h = $('head');
      $('heading').textContent = heading || '';
      if (!heading) { h.classList.remove('show'); h.hidden = true; return; }
      if (h.hidden) { h.hidden = false; void h.offsetWidth; }    // let it fade in
      h.classList.add('show');
    },
    hideHead() { $('head').classList.remove('show'); },
    // buttons are icons; the words live only in aria-label
    primary(kind, fn, opt = {}) {
      const b = $('btnPrimary');
      if (!kind) { b.hidden = true; b.onclick = null; return; }
      if (b.dataset.kind !== kind) { b.innerHTML = ICONS[kind]; b.dataset.kind = kind; }
      b.setAttribute('aria-label', COPY.aria[kind]); b.title = '';
      b.disabled = !!opt.disabled;                     // visible but asleep until it makes sense
      b.onclick = (e) => { if (b.disabled) return; FTS.audio.init(); fn(e); };
      if (b.hidden) { b.hidden = false; b.classList.remove('enter'); void b.offsetWidth; b.classList.add('enter'); }
    },
    left(buttons) {
      const box = $('bottomLeft');
      box.innerHTML = '';
      for (const bt of buttons || []) {
        const b = document.createElement('button');
        b.className = 'nav-icon enter'; b.id = bt.id || ''; b.innerHTML = ICONS[bt.icon];
        b.setAttribute('aria-label', COPY.aria[bt.icon]);
        b.disabled = !!bt.disabled;
        b.onclick = () => { FTS.audio.init(); bt.fn(); };
        box.appendChild(b);
      }
    },
    bottom(show) { $('bottom').classList.toggle('show', show); },
  };

  function cursorDot(app, ctx, progress) {
    const p = app.ptr;
    if (!p.present || p.kind === 'touch') return;
    ctx.save();
    ctx.beginPath(); ctx.arc(p.x, p.y, 2, 0, TAU); ctx.fillStyle = R.INK(0.85); ctx.fill();
    ctx.strokeStyle = R.INK(0.22); ctx.lineWidth = 1;
    ctx.beginPath(); ctx.arc(p.x, p.y, 15, 0, TAU); ctx.stroke();
    if (progress > 0) { ctx.strokeStyle = R.INK(0.85); ctx.beginPath(); ctx.arc(p.x, p.y, 15, -Math.PI / 2, -Math.PI / 2 + progress * TAU); ctx.stroke(); }
    ctx.restore();
  }
  function drawName(ctx, name, x, y, alpha = 1, spacing = 0.14, size = 30) {
    if (!name || alpha <= 0) return;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.font = `400 ${size}px "IM Fell English SC", "Iowan Old Style", Georgia, serif`;
    if ('letterSpacing' in ctx) ctx.letterSpacing = `${(spacing * size).toFixed(1)}px`;
    ctx.textAlign = 'center'; ctx.fillStyle = R.INK(0.88);
    ctx.fillText(name.toUpperCase(), x, y);
    ctx.restore();
  }
  // eyes follow the pointer loosely while the creature is still being built
  function gaze(app) {
    const p = app.ptr;
    const lx = clamp((p.x - app.cx) / (app.k * 3), -1, 1), ly = clamp((p.y - app.cy) / (app.k * 3), -1, 1);
    return (f) => { const r = -(f.tilt || 0); return { x: lx * Math.cos(r) - ly * Math.sin(r), y: lx * Math.sin(r) + ly * Math.cos(r) }; };
  }
  function staticDraw(app, ctx, t, extra) {
    const c = app.creature;
    const br = app.reduced ? 0.004 : 0.012;
    const o = Object.assign({
      x: app.cx, y: app.cy, S: app.k, t, ambiguity: false, shadow: true,
      radiusMod: (i, th, v) => v * (1 + br * Math.sin(t * 1.3 + i * 0.05)),
      eyeOpen: () => 0.9, look: gaze(app), dilation: () => 1,
    }, extra || {});
    app.lastRigs = R.drawCreature(ctx, c, o);
  }

  /* =====================================================================
     01 — SHAPE
     ===================================================================== */
  const Shape = {
    id: 1,
    enter(app) {
      const c = app.creature;
      this.t = Math.random() * 100; this.elapsed = 0; this.flash = 0; this.emerge = app.prevStage ? 1 : 0.15;
      this.live = this.live || new Float32Array(N).fill(1);
      this.ghosts = []; this.gTimer = 0; this.fx = this.fx || Math.random() * 50;
      this.prm = { sx: 1, sy: 1, lob: 0, la: 0, pro: 0, irr: 0, ph: 0, k: 3 };
      this.captured = c.captured;
      if (c.captured) {
        app.zoom = app.zoomT = this.capturedZoom || app.zoom; app.ox = app.oy = app.oxT = app.oyT = 0;
        this.showCaptured(app);
      } else {
        this.compute(app, 0, true); app.zoom = app.zoomT = 1; app.ox = app.oy = app.oxT = app.oyT = 0;
        UI.primary('next', () => app.go(2), { disabled: true });
        this.backToLegends(app);
      }
      app.ptr.on('down', () => { if (!this.captured && this.emerge > 0.35) this.capture(app); });
      app.cursor(c.captured ? 'default' : CROSSHAIR);
    },
    // interpreting a legend: until the shape is taken, one can still return to the legends
    backToLegends(app) { if (app.legend) UI.left([{ icon: 'back', fn: () => app.go(LEGENDS) }]); },
    showCaptured(app) {
      UI.left([{ id: 'btnRetake', icon: 'retake', fn: () => this.retake(app) }]);
      UI.primary('next', () => app.go(2));
    },
    retake(app) {
      const c = app.creature;
      for (let i = 0; i < N; i++) this.live[i] = c.base[i] * app.zoom;    // continue from exactly what is visible
      app.zoom = app.zoomT = 1;
      c.captured = false; this.captured = false;
      UI.left([]); UI.primary('next', () => app.go(2), { disabled: true });
      this.backToLegends(app);
      app.cursor(CROSSHAIR);
      FTS.audio.transition();
    },
    // the whole silhouette answers the cursor: width, height, proportion,
    // asymmetric extensions, protrusions and surface tension
    compute(app, dt, instant) {
      const c = app.creature, nz = c.noise, p = app.ptr, P = this.prm;
      const ar = app.area;
      const hw = (ar.x1 - ar.x0) / 2, hh = (ar.y1 - ar.y0) / 2;
      let nx, ny;
      if (p.present) { nx = clamp((p.x - app.acx) / hw, -1.2, 1.2); ny = clamp((p.y - app.acy) / hh, -1.2, 1.2); }
      else { nx = nz.noise(this.elapsed * 0.1, 1, 2) * 0.8; ny = nz.noise(this.elapsed * 0.1, 5, 6) * 0.8; }
      const ax = Math.abs(nx), ay = Math.abs(ny);
      const speed = Math.min(p.speedN, 3);
      const red = app.reduced ? 0.5 : 1;
      const k = instant ? 1 : 1 - Math.exp(-(2.5 + speed * 5) * dt);
      const tgt = {
        sx: 1 + 0.62 * Math.pow(ax, 1.1) - 0.18 * ay,                 // sideways stretch
        sy: clamp(1 - 0.5 * ny - 0.16 * ax, 0.5, 1.7),                 // up: taller · down: compressed
        lob: (0.6 * Math.pow(ax, 1.3) + 0.4 * Math.pow(ay, 1.3)) * red, // asymmetric extension toward the cursor
        la: Math.atan2(ny, nx),
        pro: clamp((Math.max(ax, ay) - 0.5) / 0.5, 0, 1) * 0.5 * red,   // more extreme near the edges
        irr: clamp(speed * 0.75, 0, 1.3) * red,                         // fast movement: irregularity
      };
      P.sx = lerp(P.sx, tgt.sx, k); P.sy = lerp(P.sy, tgt.sy, k);
      P.lob = lerp(P.lob, tgt.lob, k); P.pro = lerp(P.pro, tgt.pro, k);
      P.la = P.la - angDiff(P.la, tgt.la) * k;
      P.irr = lerp(P.irr, tgt.irr, instant ? 1 : 1 - Math.exp(-(tgt.irr > P.irr ? 6 : 1.2) * dt));
      P.ph += dt * (0.3 + P.irr);
      P.k = lerp(P.k, 3 + Math.round(P.pro * 8), k * 0.5);
      const amp = 0.34 + 0.32 * P.irr, oct = P.irr > 0.4 ? 3 : 2;
      for (let i = 0; i < N; i++) {
        const th = (i / N) * TAU;
        const cx = Math.cos(th), sy = Math.sin(th);
        const ell = 1 / Math.sqrt((cx / P.sx) ** 2 + (sy / P.sy) ** 2);
        let r = ell * (1 + amp * nz.fbm(cx * 1.05 + this.fx, sy * 1.05, this.t, oct) + 0.18 * nz.noise(cx * 0.5 + 9, sy * 0.5, this.t * 0.45));
        r += P.lob * gauss(angDiff(th, P.la), 0.55) + P.lob * 0.22 * gauss(angDiff(th, P.la + Math.PI), 0.8);
        r += P.pro * Math.pow(Math.max(0, Math.sin(P.k * th + P.ph)), 2.5);
        r *= 1 + Math.sin(this.elapsed * 1.3) * 0.025;
        // keep the whole silhouette inside the interaction area
        const lim = Math.min(hw / Math.max(Math.abs(cx), 1e-3), hh / Math.max(Math.abs(sy), 1e-3)) / app.S * 0.95;
        if (r > lim * 0.5) r = lim * 0.5 + lim * 0.45 * Math.tanh((r - lim * 0.5) / (lim * 0.45));   // soft edge, never flat
        r *= 1 + 0.05 * nz.noise(cx * 3 + this.fx, sy * 3, this.t * 0.7);
        r = Math.max(r, 0.3);
        this.live[i] = instant ? r : damp(this.live[i], r, 6 + speed * 6, dt);
      }
    },
    update(app, dt) {
      const c = app.creature;
      this.elapsed += dt;
      this.emerge = Math.min(1, this.emerge + dt / (app.reduced ? 0.3 : 0.7));
      if (!this.captured) {
        this.t += dt * (0.28 + this.prm.irr * 0.6) * (app.reduced ? 0.4 : 1);
        this.compute(app, dt);
        this.gTimer += dt;
        if (this.gTimer > 0.07) {
          this.gTimer = 0;
          this.ghosts.unshift(Float32Array.from(this.live));
          if (this.ghosts.length > (app.reduced ? 1 : 3)) this.ghosts.pop();
        }
        c.base.set(this.live);
        c.computeRadii();
      } else c.update(dt);
      this.flash = Math.max(0, this.flash - dt * 1.6);
      c.metrics.perceptionTime += dt;
    },
    capture(app) {
      const c = app.creature;
      let mean = 0; for (let i = 0; i < N; i++) mean += this.live[i]; mean /= N;
      for (let i = 0; i < N; i++) c.base[i] = this.live[i] / mean;
      app.zoom = app.zoomT = mean;                // identical on screen: nothing jumps
      this.capturedZoom = mean;
      c.captured = true; c.computeRadii();
      this.captured = true; this.flash = 1; this.ghosts = [];
      c.metrics.holdAttempts++;
      FTS.audio.capture();
      app.snapshot(1);
      app.cursor('default');
      this.showCaptured(app);
    },
    draw(app, ctx) {
      R.drawBackdrop(ctx, app.W, app.H, { lift: 0.75, cx: app.acx, cy: app.acy });
      const c = app.creature;
      ctx.save(); ctx.globalAlpha = ease(this.emerge);
      staticDraw(app, ctx, this.elapsed, {
        radiusMod: null, ghosts: this.captured ? null : this.ghosts.map((g) => g.map((v) => v / 1)),
        ghostAlpha: 0.16, crisp: this.captured ? 1 : 0.55, alpha: 1,
      });
      ctx.restore();
      if (this.flash > 0) {
        // capture: the outline it was taken in echoes outward and fades
        const u = 1 - this.flash;
        ctx.save();
        for (const [d, a] of [[0.1, 0.6], [0.26, 0.3]]) {
          const sc = app.k * (1 + d * ease(u) * 1.4);
          ctx.beginPath();
          for (let i = 0; i <= N; i++) {
            const th = (i / N) * TAU, r = c.base[i % N] * sc;
            const x = app.cx + Math.cos(th) * r, y = app.cy + Math.sin(th) * r;
            if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y);
          }
          ctx.strokeStyle = R.INK(a * this.flash); ctx.lineWidth = 1; ctx.stroke();
        }
        ctx.restore();
        const g = ctx.createRadialGradient(app.cx, app.cy, 0, app.cx, app.cy, app.S * 3);
        g.addColorStop(0, `rgba(235,231,221,${0.14 * this.flash})`); g.addColorStop(1, 'rgba(235,231,221,0)');
        ctx.fillStyle = g; ctx.fillRect(0, 0, app.W, app.H);
      }
    },
    exit() {},
  };

  /* =====================================================================
     02–07 — anatomical categories
     ===================================================================== */
  function FeatureStage(id, cat) {
    return {
      id, cat,
      enter(app) {
        this.t = 0; this.fitT = 0;
        app.fitView({ options: true }, true);
        FTS.Editor.enter(app);                    // every attached part stays editable, any category
        FTS.Selection.enter(app, cat);
        UI.left([{ icon: 'back', fn: () => app.go(id - 1) }]);
        // the last category: an original monster is named next; a legend interpretation joins the universe
        UI.primary('next', () => (id === LAST_FEATURE ? (app.legend ? app.release() : app.go(NAMING)) : app.go(id + 1)));
        app.cursor('default');
      },
      update(app, dt) {
        this.t += dt;
        app.creature.update(dt);
        FTS.Selection.update(dt);
        this.fitT -= dt;
        // the camera re-fits only while nothing is held, so parts never slide under the pointer
        if (this.fitT <= 0 && !FTS.Editor.drag && !FTS.Selection.drag) { this.fitT = 0.4; app.fitView({ options: true }); }
      },
      draw(app, ctx) {
        R.drawBackdrop(ctx, app.W, app.H, { lift: 0.82, cx: app.acx, cy: app.acy });
        staticDraw(app, ctx, this.t, { featureAlpha: FTS.Editor.featureAlpha() });
        FTS.Selection.drawOverlay(ctx);
        FTS.Editor.drawOverlay(ctx);
      },
      exit(app) { FTS.Selection.exit(); FTS.Editor.exit(); app.snapshot(id); },
      relayout(app) { app.fitView({ options: true }, true); FTS.Selection.relayout(); },
    };
  }
  const CATS = ['EYES', 'TEETH', 'HORNS', 'LIMBS', 'FORMS', 'CLAWS', 'FUR', 'AURA'];
  const FEATURE_STAGES = CATS.map((cat, i) => FeatureStage(i + 2, cat));
  const LAST_FEATURE = 9, NAMING = 10, CREATOR = 11, LEGENDS = 12, UNIVERSE = 13;

  /* =====================================================================
     08 — NAMING  ("What's my name?")
     The only written question. No form field is visible: a row of floating
     underscores receives the letters, backed by a real (invisible) input so
     typing, editing, selection, paste and assistive technology all work.
     ===================================================================== */
  const NAME_MAX = 20, NAME_SLOTS = 6;
  // the same floating slots ask two questions: the monster's own name, then (once) its creator's
  function NameStage(id, cfg) {
  return {
    id,
    enter(app) {
      const c = app.creature;
      const life = app.ensureLife();
      life.setMode('calm'); life.box = null; life.hold = false; life.forced = null;
      life.vital = 0.85; life.limbs = 0.75; life.eyesLive = true; life.intro = 1;
      life.attendT = 0; life.attendPoint = null; life.zoomRate = 1;
      this.t = 0; this.confirmed = false; this.lastType = -99; this.prev = '';
      const input = $('nameInput');
      input.maxLength = NAME_MAX;
      input.value = cfg.get(app) || '';
      $('ask').textContent = cfg.question;
      $('naming').classList.remove('done');
      $('naming').classList.add('on');
      this.slots = [];
      $('slots').innerHTML = '';
      this.render();
      this.relayout(app);
      if (app.ptr.kind === 'mouse') UI.later('focus8', 900, () => this.focus());
      UI.left([{ icon: 'back', fn: () => cfg.back(app) }]);
      this.arrow(app);
      FTS.audio.setMood('naming');
      app.cursor('default');
    },
    focus(at) {
      const input = $('nameInput');
      try { input.focus({ preventScroll: true }); } catch (_) { input.focus(); }
      if (at != null) { const k = Math.min(at, input.value.length); input.setSelectionRange(k, k); }
      this.render();
    },
    relayout(app) {
      const life = app.life, env = app.envelope();
      const ar = app.area;
      const h = (ar.y1 - ar.y0) * 0.6;
      life.zoomT = clamp(Math.min(h / (env.h * app.S), ((ar.x1 - ar.x0) * 0.7) / (env.w * app.S)), 0.1, 1.4);
      life.home = { x: app.acx - env.cx * app.S * life.zoomT, y: ar.y0 + h / 2 - env.cy * app.S * life.zoomT };
      $('naming').style.top = `${ar.y0 + h + Math.max(14, app.H * 0.02)}px`;
    },
    valid() { return $('nameInput').value.trim().length > 0; },
    arrow(app) { UI.primary('next', () => this.confirm(app), { disabled: !this.valid() }); },
    // one floating slot per character position: about six to begin with, more as the name grows
    render() {
      const input = $('nameInput'), v = input.value, box = $('slots');
      const n = Math.min(NAME_MAX, Math.max(NAME_SLOTS, v.length + 1));
      while (this.slots.length < n) {
        const i = this.slots.length;
        const el = document.createElement('span');
        el.className = 'slot';
        el.dataset.i = i;
        el.style.setProperty('--fdel', `${(-((i * 2.17) % 5)).toFixed(2)}s`);
        el.style.setProperty('--fd', `${(5.5 + ((i * 1.31) % 2.5)).toFixed(2)}s`);
        el.style.setProperty('--op', (0.55 + ((i * 0.37) % 0.35)).toFixed(2));
        el.innerHTML = '<span class="ch" aria-hidden="true"></span><span class="bar"></span>';
        box.appendChild(el);
        this.slots.push(el);
        if (i >= NAME_SLOTS) { el.classList.add('grow'); }
      }
      while (this.slots.length > n) this.slots.pop().remove();
      const focused = document.activeElement === input;
      const a = input.selectionStart, b = input.selectionEnd;
      $('naming').classList.toggle('focused', focused);
      this.slots.forEach((el, i) => {
        const ch = v[i] || '';
        const span = el.firstChild;
        if (span.textContent !== ch) {
          span.textContent = ch;
          if (ch && ch !== ' ') { el.classList.remove('new'); void el.offsetWidth; el.classList.add('new'); }
        }
        el.classList.toggle('filled', !!ch && ch !== ' ');
        el.classList.toggle('space', ch === ' ');
        el.classList.toggle('active', focused && a === b && i === a);
        el.classList.toggle('sel', focused && a !== b && i >= a && i < b);
      });
      this.prev = v;
    },
    typed(app) {
      if (this.confirmed) return;
      this.lastType = this.t;
      this.render();
      this.arrow(app);
      app.life.attendT = Math.min(1, app.life.attendT + 0.16);
      if (Math.random() < 0.3) FTS.audio.click(0.12);
    },
    confirm(app) {
      if (this.confirmed || app.stage !== id || app.transitioning) return;
      const input = $('nameInput');
      if (!this.valid()) {
        const box = $('slots');
        box.classList.remove('shake'); void box.offsetWidth; box.classList.add('shake');
        this.focus();
        return;
      }
      this.confirmed = true;
      cfg.set(app, input.value.trim());               // exactly as typed (outer spaces aside)
      input.blur();
      this.render();
      FTS.audio.named();
      $('naming').classList.add('done');
      UI.primary(null); UI.left([]);
      app.life.attendT = 1;
      UI.later('to9', app.reduced ? 500 : 1500, () => { if (app.stage === id) cfg.after(app); });
    },
    update(app, dt) {
      const life = app.life;
      this.t += dt;
      const r = $('slots').getBoundingClientRect();
      life.attendPoint = r.width ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : { x: app.W / 2, y: app.H * 0.8 };
      if (!this.confirmed && this.t - this.lastType > 2.5) life.attendT = Math.max($('nameInput').value ? 0.45 : 0.2, life.attendT - dt * 0.15);
      life.reduced = app.reduced;
      life.update(dt, app.ptr, app);
    },
    draw(app, ctx) {
      const life = app.life;
      R.drawBackdrop(ctx, app.W, app.H, { lift: 0.62, cx: life.pos.x, cy: life.pos.y });
      const o = life.drawOpts(app); o.glow = 0.5;
      app.lastRigs = R.drawCreature(ctx, app.creature, o);
    },
    exit() {
      $('naming').classList.remove('on', 'focused'); UI.clear('focus8', 'to9'); $('nameInput').blur();
      // once faded, nothing of the field remains in the page
      UI.later('clearSlots', 900, () => { if (FTS.App.stage !== NAMING && FTS.App.stage !== CREATOR) { $('slots').innerHTML = ''; $('ask').textContent = ''; this.slots = []; } });
    },
  };
  }
  const Naming = NameStage(NAMING, {
    question: COPY.naming.question,
    get: (app) => app.creature.name,
    set: (app, v) => { app.creature.name = v; },
    back: (app) => app.go(LAST_FEATURE),
    // the creator is asked only once per session
    after: (app) => { if (FTS.Archive.creator) { app.saveOriginal(); app.go(LEGENDS); } else app.go(CREATOR); },
  });
  const Creator = NameStage(CREATOR, {
    question: COPY.naming.creator,
    get: () => FTS.Archive.creator,
    set: (app, v) => { FTS.Archive.creator = v; },
    back: (app) => app.go(NAMING),
    after: (app) => { app.saveOriginal(); app.go(LEGENDS); },
  });

  // the legend space and the universe live in their own files (legend-space.js, universe.js)
  const STAGES = { 1: Shape, [NAMING]: Naming, [CREATOR]: Creator, [LEGENDS]: FTS.LegendSpace, [UNIVERSE]: FTS.Universe };
  FTS.LegendSpace.id = LEGENDS; FTS.Universe.id = UNIVERSE;
  FEATURE_STAGES.forEach((s) => { STAGES[s.id] = s; });

  const App = {
    stage: 0, cur: null, transitioning: false, life: null, history: [],
    legend: null,      // the legend being interpreted, or null for an original monster
    saved: false,      // whether the creature on stage is already in the archive
    arrival: null,     // the record that has just been released into the universe
    zoom: 1, zoomT: 1, ox: 0, oy: 0, oxT: 0, oyT: 0,
    init(p, canvas) {
      this.p = p; this.canvas = canvas; this.ctx = p.drawingContext;
      this.ptr = new FTS.PointerInput(canvas);
      const mq = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
      this.reduced = !!(mq && mq.matches);
      if (mq && mq.addEventListener) mq.addEventListener('change', (e) => { this.reduced = e.matches; document.documentElement.classList.toggle('reduced', this.reduced); });
      document.documentElement.classList.toggle('reduced', this.reduced);
      this.creature = new FTS.Creature();
      this.layout();
      this.bindUI();
      this.last = performance.now();
      this.slow = 0;
      // sound starts as soon as the browser allows it (first interaction at the latest)
      FTS.audio.init();
      const wake = () => { FTS.audio.init(); };
      window.addEventListener('pointerdown', wake, { once: false, passive: true });
      window.addEventListener('keydown', wake, { once: false });
      // v5: no introduction — the unknown is simply there
      UI.bottom(true);
      this.start();
    },
    start() {
      // ?stage=universe or ?stage=legends opens straight there (presentation / testing)
      const want = (new URLSearchParams(location.search).get('stage') || '').toLowerCase();
      if (want === 'universe') { this.creature = null; this._swap(UNIVERSE); }
      else if (want === 'legends') { this.creature = null; this._swap(LEGENDS); }
      else this._swap(1);
    },
    layout() {
      this.W = window.innerWidth; this.H = window.innerHeight;
      this.computeArea();
      this.updateView(0, true);
      if (this.cur && this.cur.relayout) this.cur.relayout(this);
    },
    // headings exist only at 10 (naming) and 11 (ending); elsewhere the creature also takes the top.
    // The scale S always comes from the full, text-free area so nothing jumps when a heading appears.
    computeArea() {
      const mobile = this.W < 760;
      const headed = this.cur ? !!(this.cur.heading || this.cur.headed) : false;
      const free = mobile ? 40 : Math.max(44, this.H * 0.06);
      const top = headed ? (mobile ? 118 : Math.max(136, this.H * 0.19)) : free;
      const bottom = mobile ? 92 : Math.max(96, this.H * 0.13);
      this.area = { x0: this.W * 0.06, x1: this.W * 0.94, y0: top, y1: this.H - bottom };
      this.acx = this.W / 2; this.acy = (this.area.y0 + this.area.y1) / 2;
      const ah = this.H - bottom - free, aw = this.area.x1 - this.area.x0;
      this.S = Math.min(ah * 0.3, aw * 0.24);                 // 01: the shape fills ~55–70% of the area
      this.safeTop = top; this.safeBottom = bottom;
    },
    // where the creature lives during 02–07; the floating parts compose around it
    featureZone() {
      const W = this.W, hw = W < 760 ? W * 0.3 : W * 0.23;
      return { x0: W / 2 - hw, x1: W / 2 + hw, y0: this.area.y0, y1: this.area.y1 };
    },
    // the corners kept clear for the two arrows
    navZones() {
      const W = this.W, H = this.H, s = W < 760 ? 84 : 120;
      const z = [{ x0: 0, y0: H - s, x1: s, y1: H }, { x0: W - s, y0: H - s, x1: W, y1: H }, { x0: W - 80, y0: 0, x1: W, y1: 80 }];
      if (this.legend) z.push({ x0: 0, y0: 0, x1: Math.min(W * 0.5, 340), y1: 96 });   // the legend's name, top left
      return z;
    },
    // camera: fit the whole creature into the free part of the area
    fitView(opt, instant) {
      const c = this.creature;
      const b = c.bounds();
      const ar = this.area;
      let x0 = ar.x0, x1 = ar.x1;
      if (opt.options) { const z = this.featureZone(); x0 = z.x0; x1 = z.x1; }
      const aw = x1 - x0, ah = ar.y1 - ar.y0;
      const fill = opt.roomy ? 0.82 : 0.86;
      let z = Math.min((aw * fill) / (b.w * this.S), (ah * fill) / (b.h * this.S));
      z = clamp(z, 0.15, opt.roomy ? 1.15 : 1.25);
      this.zoomT = z;
      this.oxT = (x0 + x1) / 2 - this.acx - b.cx * this.S * z;
      this.oyT = -b.cy * this.S * z;
      if (instant) { this.zoom = this.zoomT; this.ox = this.oxT; this.oy = this.oyT; }
      this.updateView(0, instant);
    },
    updateView(dt, instant) {
      if (!instant && dt) {
        this.zoom = damp(this.zoom, this.zoomT, 3, dt);
        this.ox = damp(this.ox, this.oxT, 3, dt); this.oy = damp(this.oy, this.oyT, 3, dt);
      }
      this.k = this.S * this.zoom;
      this.cx = this.acx + this.ox; this.cy = this.acy + this.oy;
    },
    toLocal(x, y) { return { x: (x - this.cx) / this.k, y: (y - this.cy) / this.k }; },
    toScreen(x, y) { return { x: this.cx + x * this.k, y: this.cy + y * this.k }; },
    cursor(c) { this.canvas.style.cursor = c; },
    envelope() { return this.creature.poseEnvelope(); },

    ensureLife() {
      const c = this.creature;
      if (!this.life || this.life.c !== c) {
        this.life = new FTS.Behavior(c, FTS.temperament(c.metrics, c), this);
        this.life.intro = 1;
      } else this.life.refresh();
      this.life.reduced = this.reduced;
      this.life.events = (e) => this.lifeEvent(e);
      return this.life;
    },
    lifeEvent(e) {
      const m = this.creature.metrics, A = FTS.audio;
      const soft = this.stage >= NAMING;
      if (this.stage >= LEGENDS) return;                    // the universe has its own quiet sound
      switch (e) {
        case 'breath': m.breaths++; A.breath(soft ? 0.45 : 0.85, this.life.temp.tempo); break;
        case 'defend': m.defends++; A.growl(); break;
        case 'retreat': m.retreats++; if (!soft) A.click(0.5); break;
        case 'investigate': m.investigations++; break;
        case 'click': A.click(soft ? 0.35 : 0.7); break;
        case 'stretch': A.creak(); break;
        case 'startle': A.click(0.35); break;
        case 'jaw': A.jaw(); break;
        default: break;
      }
    },

    frame() {
      const now = performance.now();
      const dt = Math.min(0.05, (now - this.last) / 1000);
      this.last = now;
      this.perf(dt);
      const ctx = (this.ctx = this.p.drawingContext);
      this.ptr.update(dt, this.cur && this.stage < NAMING && this.creature ? this.creature.metrics : null);
      this.updateView(dt);
      if (this.cur) { this.cur.update(this, dt); this.cur.draw(this, ctx); }
      else { ctx.fillStyle = '#000'; ctx.fillRect(0, 0, this.W, this.H); }
      R.drawVignette(ctx, this.W, this.H, 0.7);
      R.drawGrain(ctx, this.W, this.H, this.cur ? 0.05 : 0.035, !this.reduced);
    },
    perf(dt) {
      if (dt > 0.03) this.slow++; else this.slow = Math.max(0, this.slow - 1);
      if (this.slow > 90 && this.p.pixelDensity() > 1) { this.p.pixelDensity(1); this.slow = 0; }
    },
    snapshot(s) {
      const cv = R.renderSpecimen(this.creature, 200, { grain: 0.04, eyeOpen: () => 0.85, ambiguity: false });
      this.creature.snapshots[s] = cv.toDataURL('image/jpeg', 0.75);
    },

    _swap(n) {
      try { if (this.cur) this.cur.exit(this); } catch (err) { console.error(err); }
      this.prevStage = this.stage;
      this.stage = n;
      if (this.creature) this.creature.stage = n;
      this.cur = STAGES[n];
      this.ptr.clearHandlers();
      this.ptr.enabled = true;
      UI.primary(null); UI.left([]);
      this.computeArea();                          // text-free stages get the whole height
      this.cur.enter(this);
      UI.head(this.cur.heading);
      if (n <= LAST_FEATURE) FTS.audio.setMood('construct');
      // while a legend is being interpreted, its name stays quietly at hand
      FTS.LegendNote.show(this.legend && n <= LAST_FEATURE ? this.legend : null);
    },
    go(n) {
      if (this.transitioning || n === this.stage) return false;
      if (!STAGES[n]) return false;
      this.transitioning = true;
      UI.hideHead();
      setTimeout(() => {
        this._swap(n);
        setTimeout(() => { this.transitioning = false; }, 250);
      }, this.reduced ? 120 : 380);
      return true;
    },
    // a new, empty creature: for an original monster (legend = null) or a legend's interpretation
    fresh(legend, onReady) {
      if (this.transitioning) return;
      this.transitioning = true;
      const veil = $('veil'); veil.classList.add('on');
      setTimeout(() => {
        try { if (this.cur) this.cur.exit(this); } catch (err) { console.error(err); }
        this.cur = null; this.stage = 0; this.prevStage = 0;
        this.creature = new FTS.Creature();
        this.legend = legend || null; this.saved = false;
        Shape.live = null; Shape.capturedZoom = null;
        this.life = null; this.history = [];
        this.lastRigs = null; this.zoom = this.zoomT = 1; this.ox = this.oy = this.oxT = this.oyT = 0;
        $('options').innerHTML = '';
        this.updateView(0, true);
        this._swap(1);
        veil.classList.remove('on');
        setTimeout(() => { this.transitioning = false; if (onReady) onReady(); }, 300);
      }, this.reduced ? 200 : 700);
    },
    restart() { this.fresh(null); },
    beginCreation(legendId) { this.fresh(legendId); },
    // the first, freely imagined monster joins the unclassified family
    saveOriginal() {
      if (this.saved) return;
      const rec = FTS.Archive.record(this.creature, { creator: FTS.Archive.creator, personalName: this.creature.name });
      this.saved = true;
      FTS.Archive.add(rec).catch((err) => console.error(err));
    },
    // a finished interpretation is released into the universe
    release() {
      if (this.transitioning || this.saved) return;
      const rec = FTS.Archive.record(this.creature, { legend: this.legend, creator: FTS.Archive.creator });
      this.saved = true;
      this.arrival = rec;
      FTS.Archive.add(rec).catch((err) => console.error(err));
      this.go(UNIVERSE);
    },

    bindUI() {
      const ns = () => (this.stage === NAMING || this.stage === CREATOR ? this.cur : null);
      $('naming').addEventListener('submit', (e) => { e.preventDefault(); if (ns()) ns().confirm(this); });
      const input = $('nameInput');
      input.addEventListener('input', () => { if (ns()) ns().typed(this); });
      ['focus', 'blur', 'keyup', 'select', 'click'].forEach((ev) => input.addEventListener(ev, () => { if (ns()) ns().render(); }));
      document.addEventListener('selectionchange', () => { if (ns() && document.activeElement === input) ns().render(); });
      // pressing an underscore puts the caret there
      $('slots').addEventListener('pointerdown', (e) => {
        const st = ns();
        if (!st || st.confirmed) return;
        e.preventDefault();
        const s = e.target.closest('.slot');
        st.focus(s ? +s.dataset.i : input.value.length);
      });
      // only an unfinished creature is worth a warning: everything released is already kept
      window.addEventListener('beforeunload', (e) => {
        if (this.creature && this.creature.captured && !this.saved && this.stage < LEGENDS) { e.preventDefault(); e.returnValue = ''; }
      });
      // the discreet sound control
      const snd = $('btnSound');
      const paint = () => { snd.innerHTML = ICONS[FTS.audio.muted ? 'soundOff' : 'soundOn']; snd.setAttribute('aria-pressed', String(!FTS.audio.muted)); };
      snd.setAttribute('aria-label', COPY.aria.sound); paint();
      snd.addEventListener('click', () => { FTS.audio.init(); FTS.audio.setMuted(!FTS.audio.muted); paint(); });
      document.addEventListener('visibilitychange', () => {
        if (document.hidden) { if (FTS.audio.ctx) FTS.audio.ctx.suspend(); }
        else if (FTS.audio.ctx && this.stage) FTS.audio.ctx.resume();
      });
    },
  };

  FTS.App = App;
  FTS.UI = UI;
  FTS.Stages = STAGES;
  FTS.StageHelpers = { drawName, cursorDot, staticDraw, gaze };
  FTS.STAGE = { LAST_FEATURE, NAMING, CREATOR, LEGENDS, UNIVERSE };
})();

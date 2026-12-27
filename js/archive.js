/* ==========================================================================
   FEAR TAKES SHAPE — archive.js  (v12)
   The collective archive of imagined creatures.

   A record keeps the creature's configuration, never a flattened picture,
   so every creature can be rebuilt and stay alive in the universe:

     {
       id            unique identifier (UUID v4)
       v             record format (1)
       kind          'legend' | 'original'
       legend        legend id ('yeti', …) or null for an original monster
       family        legend id, or 'unclassified'
       creator       the creator's name, as typed
       personalName  the monster's own name (originals), else ''
       createdAt     ISO 8601 date
       seed          the creature's random seed (outline noise, feature seeds)
       anim          { phase, tempo, amplitude } — its individual rhythm
       creature      Creature.toJSON(): the captured outline (base radii),
                     the sculpted deformation, and every anatomical part in
                     layer order — key, type, variant, angle, depth, scale,
                     rotation, length, side, limb target, seed …
       demo          true only for generated demonstration creatures
     }

   Storage goes through an adapter with an asynchronous interface, so the
   local prototype and a future shared database look the same to the rest
   of the code:

     adapter.list()        → Promise<record[]>
     adapter.add(record)   → Promise<record>

   ---- Connecting a shared database (later) ------------------------------
   Write an adapter with the two methods above and register it before the
   page starts:  FTS.Archive.use(myAdapter).  For example with Supabase, a
   table `creatures (id uuid primary key, created_at timestamptz, legend
   text, family text, creator text, personal_name text, record jsonb)`:

     const SupabaseAdapter = (client) => ({
       async list() { const { data } = await client.from('creatures').select('record').order('created_at'); return data.map((r) => r.record); },
       async add(rec) { await client.from('creatures').insert({ id: rec.id, created_at: rec.createdAt, legend: rec.legend, family: rec.family, creator: rec.creator, personal_name: rec.personalName, record: rec }); return rec; },
     });

   Firebase/Firestore works the same way (a `creatures` collection keyed by
   id). Until then, the 'local' adapter keeps creatures in this browser only:
   they survive a refresh, but are NOT shared with other devices or people.
   ========================================================================== */
(function () {
  'use strict';
  const FTS = window.FTS;
  const KEY = 'fts.archive.v1';
  const CREATOR_KEY = 'fts.creator';

  function uuid() {
    if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
    const b = new Uint8Array(16);
    (window.crypto || {}).getRandomValues ? crypto.getRandomValues(b) : b.forEach((_, i) => { b[i] = Math.random() * 256; });
    b[6] = (b[6] & 0x0f) | 0x40; b[8] = (b[8] & 0x3f) | 0x80;
    const h = Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');
    return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
  }

  /* ---------------- adapters ---------------- */
  const LocalAdapter = {
    name: 'local',
    async list() {
      if (FTS.CONFIG && FTS.CONFIG.fresh) return [];
      try { const raw = localStorage.getItem(KEY); const a = raw ? JSON.parse(raw) : []; return Array.isArray(a) ? a : []; }
      catch (_) { return []; }
    },
    async add(rec) {
      const all = await this.list();
      all.push(rec);
      try { localStorage.setItem(KEY, JSON.stringify(all)); }
      catch (err) {
        // storage full or unavailable: keep it for this visit and say so in the console
        console.warn('FEAR TAKES SHAPE: this creature could not be stored in the browser', err);
        Archive._volatile.push(rec);
      }
      return rec;
    },
  };

  /* ---------------- the archive ---------------- */
  const Archive = {
    adapter: LocalAdapter,
    _volatile: [],
    _cache: null,
    use(adapter) { this.adapter = adapter; this._cache = null; },
    async list() {
      if (!this._cache) {
        const stored = await this.adapter.list();
        this._cache = stored.filter((r) => r && r.id && r.creature).concat(this._volatile);
      }
      return this._cache.slice();
    },
    async add(rec) {
      const saved = await this.adapter.add(rec);
      if (this._cache && !this._cache.some((r) => r.id === saved.id)) this._cache.push(saved);
      return saved;
    },
    // a creature as a record (heavy session-only data — snapshots — is left out)
    record(creature, { legend = null, creator = '', personalName = '' } = {}) {
      const j = creature.toJSON();
      delete j.snapshots;
      const temp = FTS.temperament(creature.metrics, creature);
      return {
        id: uuid(), v: 1,
        kind: legend ? 'legend' : 'original',
        legend, family: legend || 'unclassified',
        creator: (creator || '').trim(), personalName: (personalName || '').trim(),
        createdAt: new Date().toISOString(),
        seed: creature.seed,
        anim: { phase: Math.random() * Math.PI * 2, tempo: +temp.tempo.toFixed(3), amplitude: +temp.amplitude.toFixed(3) },
        creature: j,
        demo: false,
      };
    },
    // the creator is asked once and kept for the rest of the session (and across a refresh)
    get creator() { try { return sessionStorage.getItem(CREATOR_KEY) || ''; } catch (_) { return this._creator || ''; } },
    set creator(v) { this._creator = v; try { sessionStorage.setItem(CREATOR_KEY, v); } catch (_) { /* private mode */ } },
    // a short, human title for a record: "DANI'S YETI", "MORROW", "SPECIMEN 03 · YETI"
    title(rec) {
      if (rec.demo) return rec.personalName;
      if (rec.kind === 'legend') {
        const L = FTS.LEGEND[rec.legend];
        const who = rec.creator || 'Someone';
        return `${who}’${/s$/i.test(who) ? '' : 's'} ${L ? L.name : rec.legend}`;
      }
      return rec.personalName || 'Unnamed';
    },
    byline(rec) {
      if (rec.demo) return 'demonstration specimen · not made by a visitor';
      if (rec.kind === 'legend') return '';
      return rec.creator ? `imagined by ${rec.creator}` : '';
    },
  };

  /* ---------------- demonstration creatures ----------------
     A small, generated population so the universe is not empty on a first
     visit. They are flagged `demo: true`, carry no person's name and are
     never written to storage. Deterministic: the same specimens every time. */
  function demoCreature(seed, legendId) {
    const A = FTS.Anatomy, R = FTS.mulberry32(seed);
    const c = new FTS.Creature(seed);
    const N = FTS.Creature.N, TAU = FTS.TAU;
    const sx = 0.8 + R() * 0.6, sy = 0.75 + R() * 0.6, lobes = 2 + Math.floor(R() * 4), amp = 0.12 + R() * 0.22, la = R() * TAU;
    let mean = 0;
    for (let i = 0; i < N; i++) {
      const th = (i / N) * TAU, cx = Math.cos(th), sy_ = Math.sin(th);
      let r = 1 / Math.sqrt((cx / sx) ** 2 + (sy_ / sy) ** 2);
      r *= 1 + amp * c.noise.fbm(cx * 1.1, sy_ * 1.1, seed % 97, 2) + 0.12 * Math.pow(Math.max(0, Math.sin(lobes * th + la)), 2);
      c.base[i] = Math.max(0.35, r); mean += c.base[i];
    }
    mean /= N;
    for (let i = 0; i < N; i++) c.base[i] /= mean;
    c.captured = true;
    c.computeRadii();
    const L = legendId && FTS.LEGEND[legendId];
    const pool = Object.keys(A.ITEMS);
    const pick = (arr) => arr[Math.floor(R() * arr.length)];
    const keys = [];
    if (L) { const pr = L.priority.slice(); for (let i = 0; i < 2 + Math.floor(R() * 2); i++) keys.push(pr.splice(Math.floor(R() * pr.length), 1)[0]); }
    // eyes almost always, a mouth often, a couple of free choices — unexpected combinations included
    if (!keys.some((k) => A.ITEMS[k].type === 'eyes')) keys.unshift(pick(['eye-red', 'eye-narrow', 'eye-round', 'eye-slit', 'eye-hollow', 'eye-irregular', 'eye-reptile', 'eye-ember', 'eye-cluster']));
    if (R() < 0.75) keys.push(pick(A.LIB.TEETH.map((it) => it.key)));
    for (let i = 0; i < 1 + Math.floor(R() * 2); i++) keys.push(pick(pool));
    if (R() < 0.45 && !L) keys.push(pick(A.LIB.FUR.map((it) => it.key)));
    // body-edge parts first, surface parts after (as people tend to build)
    keys.sort((a, b) => (A.SURFACE.has(A.ITEMS[a].type) ? 1 : 0) - (A.SURFACE.has(A.ITEMS[b].type) ? 1 : 0));
    for (const key of keys) {
      if (!A.ITEMS[key]) continue;
      if (A.ITEMS[key].type === 'claws' && !c.features.some((f) => A.LIMBLIKE.has(f.type))) continue;
      const pl = FTS.Attach.place(c, key, R);
      const f = A.create(key, c.rng, pl.angle, pl.depth, pl.extra);
      f.grow = 1; f.scale = f.scaleT = f.scaleT * (0.85 + R() * 0.35);
      if (f.type === 'tendril') { f.length = f.lengthT; f.bend = f.bendT; }
      c.add(f);
      c.computeRadii();
    }
    c.metrics.speedSum = R() * 2; c.metrics.speedSamples = 1; c.metrics.manipulation = R() * 6;
    return c;
  }
  const DEMO_PER_FAMILY = 6;
  function demos() {
    if (!FTS.CONFIG || !FTS.CONFIG.demos) return [];
    const out = [];
    const families = FTS.LEGENDS.map((L) => L.id).concat(['unclassified']);
    families.forEach((fam, fi) => {
      const n = fam === 'unclassified' ? 6 : DEMO_PER_FAMILY;
      for (let i = 0; i < n; i++) {
        const seed = 0x5eed0000 + fi * 101 + i * 7919;
        const c = demoCreature(seed, fam === 'unclassified' ? null : fam);
        const L = FTS.LEGEND[fam];
        const num = String(i + 1).padStart(2, '0');
        const j = c.toJSON(); delete j.snapshots;
        out.push({
          id: `demo-${fam}-${num}`, v: 1, kind: L ? 'legend' : 'original', legend: L ? fam : null, family: fam,
          creator: '', personalName: `Specimen ${num}`,
          createdAt: '2026-01-01T00:00:00.000Z', seed, anim: { phase: (seed % 628) / 100, tempo: 0.7 + ((seed >> 3) % 60) / 100, amplitude: 0.6 + ((seed >> 5) % 70) / 100 },
          creature: j, demo: true,
        });
      }
    });
    return out;
  }

  Archive.demos = demos;
  Archive.demoCreature = demoCreature;
  Archive.uuid = uuid;
  Archive.LocalAdapter = LocalAdapter;
  FTS.Archive = Archive;
})();

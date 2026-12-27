/* ==========================================================================
   FEAR TAKES SHAPE — config.js   (development configuration)

   archive        which archive adapter stores the collective universe.
                  'local' keeps every creature in this browser (localStorage).
                  A shared database adapter can be registered later
                  (see js/archive.js, "Connecting a shared database").
   demos          show the clearly labelled demonstration creatures.
   universeSize   size of the wrapping world plane, in world units.

   URL switches:  ?debug=1   console diagnostics
                  ?fresh=1   ignore this browser's archive for one visit
   ========================================================================== */
(function () {
  'use strict';
  const FTS = (window.FTS = window.FTS || {});

  FTS.CONFIG = {
    archive: 'local',
    demos: true,
    universeSize: { w: 9000, h: 6000 },
    debug: false,
    fresh: false,
  };

  try {
    const q = new URLSearchParams(window.location.search);
    if (q.get('debug') === '1') FTS.CONFIG.debug = true;
    if (q.get('fresh') === '1') FTS.CONFIG.fresh = true;
  } catch (_) { /* ignore */ }
})();

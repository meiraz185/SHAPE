/* ==========================================================================
   FEAR TAKES SHAPE — icons.js
   Thin-stroke icons that replace the text buttons. One style throughout:
   24×24, 1.3px muted strokes in currentColor, round caps.
   ========================================================================== */
(function () {
  'use strict';
  const FTS = (window.FTS = window.FTS || {});
  const svg = (d) => `<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${d}</svg>`;
  FTS.ICONS = {
    next: svg('<path d="M5 12h14"/><path d="M13.5 6.5 19 12l-5.5 5.5"/>'),
    back: svg('<path d="M19 12H5"/><path d="M10.5 6.5 5 12l5.5 5.5"/>'),
    confirm: svg('<path d="M5 12h14"/><path d="M13.5 6.5 19 12l-5.5 5.5"/>'),
    retake: svg('<path d="M5.2 13.5A7 7 0 1 0 7.05 7.05"/><path d="M6.6 3.6v3.9h3.9"/>'),
    restart: svg('<path d="M18.8 13.5A7 7 0 1 1 16.95 7.05"/><path d="M17.4 3.6v3.9h-3.9"/>'),
    undo: svg('<path d="M9.5 6 5 10.5 9.5 15"/><path d="M5 10.5h9.5a4.5 4.5 0 0 1 0 9H12"/>'),
    contain: svg('<path d="M7 5h10"/><path d="M8 5v2.5C6.2 8.6 5.5 10.6 5.5 13v3.5A3.5 3.5 0 0 0 9 20h6a3.5 3.5 0 0 0 3.5-3.5V13c0-2.4-.7-4.4-2.5-5.5V5"/>'),
    plus: svg('<path d="M12 5.5v13M5.5 12h13"/>'),
    imagine: svg('<path d="M12 5.5v13M5.5 12h13"/>'),
    leave: svg('<path d="M19 12H5"/><path d="M10.5 6.5 5 12l5.5 5.5"/>'),
    universe: svg('<circle cx="12" cy="12" r="7.5" stroke-dasharray="1.2 2.6"/><circle cx="12" cy="12" r="1.3"/>'),
    soundOn: svg('<path d="M4.5 9.5h3l4-3.5v12l-4-3.5h-3z"/><path d="M15 9.2a4 4 0 0 1 0 5.6"/><path d="M17.6 6.8a7.5 7.5 0 0 1 0 10.4"/>'),
    soundOff: svg('<path d="M4.5 9.5h3l4-3.5v12l-4-3.5h-3z"/><path d="M15.5 10l4 4M19.5 10l-4 4"/>'),
  };
})();

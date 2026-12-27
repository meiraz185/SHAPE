/* ==========================================================================
   FEAR TAKES SHAPE — copy.js
   All interface text in one place. Edit freely; nothing else needs to change.
   ========================================================================== */
(function () {
  'use strict';
  const FTS = (window.FTS = window.FTS || {});

  FTS.COPY = {
    // v5: language is almost absent. Only the naming stage and the ending show text.
    // Everything under `aria` is read by assistive technology only, never shown.
    aria: {
      next: 'Continue', back: 'Back', retake: 'Retake the shape', undo: 'Undo',
      restart: 'Start again', contain: 'Contain',
      sound: 'Sound on or off', imagine: 'Imagine another creature', legend: 'Read the legend again',
      leave: 'Step back', universe: 'The universe of creatures',
    },

    // the only question asked while the creature is made — asked by the creature
    naming: {
      question: "What's my name?",
      creator: 'And who imagined me?',
    },

    // the universe (shown only where it is needed)
    universe: {
      demo: 'demonstration specimen · not made by a visitor',
      local: 'kept in this browser only',
    },

    // accessible names of the floating anatomical options (not displayed)
    features: {
      'eye-red': 'Red glowing eye', 'eye-narrow': 'Narrow eye', 'eye-round': 'Large round eye',
      'eye-irregular': 'Irregular eye', 'eye-slit': 'Vertical pupil', 'eye-hollow': 'Hollow eye',
      'mouth-fangs': 'Long fangs', 'mouth-rows': 'Irregular rows', 'mouth-triangle': 'Predator teeth',
      'mouth-wide': 'Wide mouth', 'mouth-small': 'Small opening', 'mouth-asym': 'Asymmetrical jaw',
      'horn-long': 'Long curved horn', 'horn-short': 'Short sharp horn', 'horn-twisted': 'Twisted horn',
      'horn-branch': 'Branching horn', 'horn-thick': 'Thick animal horn', 'horn-irregular': 'Organic protrusion',
      'leg-bigfoot': 'Large hairy foot', 'arm-bighand': 'Oversized hand', 'arm-thin': 'Long thin arm',
      'leg-animal': 'Distorted animal leg', 'leg-muscular': 'Thick irregular leg', 'tentacle': 'Elongated appendage',
      'claw-curved': 'Long curved claws', 'claw-nails': 'Sharp pointed nails', 'claw-talons': 'Thick talons',
      'claw-fingers': 'Elongated clawed fingers', 'claw-shards': 'Sharp protrusions',
      'fur-tangled': 'Long tangled hair', 'fur-thick': 'Thick dark fur', 'fur-sparse': 'Sparse strands',
      'fur-patches': 'Patches of hair', 'fur-rough': 'Rough animal fur', 'fur-hanging': 'Long hanging hair',
      // v12 · parts for the legends
      'eye-reptile': 'Reptilian eye', 'eye-giant': 'Enormous eye', 'eye-ember': 'Glowing red eyes', 'eye-cluster': 'Cluster of eyes',
      'antler': 'Antlers of bark', 'branches': 'Branches', 'antenna': 'Feathered antennae',
      'leg-bigfeet': 'Enormous feet', 'arm-long': 'Very long arm',
      'neck': 'Long neck and small head', 'tail-curved': 'Curling tail', 'fin': 'Fin', 'wing': 'Torn wing',
      'roots': 'Roots', 'tentacle-heavy': 'Heavy tentacle',
      'hair-long': 'Long black hair', 'moss': 'Moss',
      'leaves': 'Leaves', 'drape': 'Flowing pale fabric', 'wraith': 'Ghostly trailing form',
      'flame': 'Cold flame', 'lights': 'Floating lights', 'particles': 'Drifting motes of light',
    },
  };
})();

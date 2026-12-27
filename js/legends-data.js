/* ==========================================================================
   FEAR TAKES SHAPE — legends-data.js  (v12)
   The eight legends: the research the door scenes carried, now the starting
   point of every interpretation.

     legend   what the stories and reported sightings describe
     known    what is actually established (kept apart on purpose)
     priority anatomical parts offered first when someone interprets this
              legend; every other part stays available
     air      the atmosphere of this family's region in the universe

   Text is deliberately short: it should leave room to imagine.
   ========================================================================== */
(function () {
  'use strict';
  const FTS = (window.FTS = window.FTS || {});

  FTS.LEGENDS = [
    {
      id: 'nessie', name: 'Nessie', origin: 'Loch Ness · Scotland',
      legend: 'A creature said to live in the deep, dark water of Loch Ness. Witnesses describe a long neck, a small head and dark humps breaking the surface.',
      known: 'Sightings have been reported since the 1930s. A 2018 DNA survey of the loch found no trace of a large reptile.',
      priority: ['neck', 'tail-curved', 'fin', 'eye-reptile', 'mouth-small'],
      air: 'water',
    },
    {
      id: 'bigfoot', name: 'Bigfoot', origin: 'Forests of North America',
      legend: 'A huge, ape-like figure said to walk upright through the forests of the Pacific Northwest. Described as covered in dark hair, with long arms and enormous feet.',
      known: 'Footprints, blurred films and sightings are often cited. No body, bones or confirmed specimen has ever been found.',
      priority: ['leg-bigfeet', 'arm-bighand', 'arm-long', 'fur-thick', 'fur-rough', 'leg-bigfoot'],
      air: 'shadow',
    },
    {
      id: 'kraken', name: 'Kraken', origin: 'Norwegian & Scandinavian seas',
      legend: 'A legendary sea creature from Scandinavian folklore, often described as an enormous creature with powerful tentacles capable of threatening ships.',
      known: 'The legend may have grown from real giant squid — deep-sea animals over ten metres long, first photographed alive in 2004.',
      priority: ['tentacle-heavy', 'tentacle', 'eye-giant', 'eye-cluster', 'mouth-rows'],
      air: 'deep',
    },
    {
      id: 'mothman', name: 'Mothman', origin: 'Point Pleasant · West Virginia, USA',
      legend: 'A mysterious winged figure reported in West Virginia in 1966 and 1967. Witnesses have described a human-sized creature with large wings and glowing red eyes.',
      known: 'No physical evidence exists. Some have suggested witnesses saw a large bird, such as a crane or an owl.',
      priority: ['wing', 'antenna', 'eye-ember', 'claw-talons', 'arm-thin'],
      air: 'eyes',
    },
    {
      id: 'leshy', name: 'Leshy', origin: 'Slavic folklore · forests of Eastern Europe',
      legend: 'A shape-shifting guardian of the forest. Said to appear as a tall figure of bark, moss and branches with glowing eyes, to grow as tall as the trees or shrink into the grass, and to lead travellers astray.',
      known: 'A spirit of belief and storytelling rather than a reported animal. There is no physical evidence.',
      priority: ['antler', 'branches', 'roots', 'moss', 'leaves'],
      air: 'growth',
    },
    {
      id: 'yeti', name: 'Yeti', origin: 'The Himalayas · Nepal & Tibet',
      legend: 'A mysterious creature said to inhabit the snowy mountains of the Himalayas. Often described as a large, human-like figure covered in thick fur, with powerful limbs and unusually large feet.',
      known: 'Footprints in the snow led to many expeditions. A 2017 DNA study of alleged Yeti remains traced them to bears and, in one case, a dog.',
      priority: ['fur-thick', 'fur-hanging', 'leg-bigfeet', 'leg-muscular', 'arm-bighand'],
      air: 'cold',
    },
    {
      id: 'yuki', name: 'Yuki-onna', origin: 'Japanese folklore',
      legend: 'The “snow woman”, who appears on snowy nights in the mountains. Described as tall and pale, almost translucent, with very long black hair and a white kimono. She leaves no footprints and vanishes into mist.',
      known: 'A figure of folklore and literature, written down by Lafcadio Hearn in Kwaidan (1904) — not a reported animal.',
      priority: ['hair-long', 'drape', 'wraith', 'eye-slit', 'mouth-small'],
      air: 'snow',
    },
    {
      id: 'wisp', name: 'Will-o’-the-wisp', origin: 'British folklore · marshes and bogs',
      legend: 'Mysterious lights seen hovering over marshes at night. They drift, flicker and retreat, and are said to lead travellers off the path and into the mire.',
      known: 'Some scientists have proposed that gases from decaying plants may ignite on their own. No explanation has been confirmed.',
      priority: ['flame', 'lights', 'particles', 'eye-hollow', 'wraith'],
      air: 'lights',
    },
  ];
  FTS.LEGEND = {};
  for (const L of FTS.LEGENDS) FTS.LEGEND[L.id] = L;
  // the freely imagined first monsters form a ninth, unclassified family
  FTS.UNCLASSIFIED = { id: 'unclassified', name: 'Unclassified', origin: 'Imagined without a legend', air: 'none' };
})();

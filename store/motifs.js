// The Store images, in upload order (docs/MARKETING-STRATEGIE.md, section 8). The design is the Claude
// Design canvas "Missing Hours Store-Bilder" (artboards ms-01 ... ms-05, mac-01 ... mac-05), approved by
// Sebastian on 2026-12-07. key = screenshots.<key> in store/listing/<language>.json. layout = the layout
// in store/template/index.html. windowAt = top left corner of the app window in the 1920 x 1080 image: the
// canvas places it with left/top on an element with zoom 1.5, which scales the offsets too (796 px -> 1194).
// Images 1 and 4 show the real app window (capture), 2 and 5 are
// sections of the website (missing-hours.app), 3 has no app.
//
// No Super hero art any more (Sebastian's decision of 2026-12-07); the old one is removed by hand in
// Partner Center (docs/MICROSOFT-STORE.md).
const MOTIFS = [
  { file: '01-start', key: 'start', theme: 'light', layout: 'app', capture: 'morning', windowAt: { x: 1194, y: 63 } },
  { file: '02-how', key: 'how', theme: 'light', layout: 'how' },
  { file: '03-cost', key: 'cost', theme: 'dark', layout: 'cost' },
  { file: '04-sum', key: 'sum', theme: 'light', layout: 'app', capture: 'afternoon', windowAt: { x: 1198.5, y: 63 } },
  { file: '05-privacy', key: 'privacy', theme: 'dark', layout: 'privacy' },
];

// The app states the images capture (store/demo-day.js SHOT_TIMES for the clock). scrollTo = time of
// day at the top of the timeline; select = demo-day title keys of the blocks clicked (selection sum).
const CAPTURES = {
  morning: { scrollTo: '08:45' },
  afternoon: { scrollTo: '13:15', select: ['processMap', 'clientPortal', 'kickoff'] },
};

// The two Stores. The Mac images are the Microsoft ones at 3/4 size with a 45 px band above and below
// (1440 x 900, 16:10), with the Mac title bar, "Mac" instead of "PC" and Outlook instead of Explorer.
const STORES = {
  microsoft: { platform: 'windows', dir: 'microsoft' },
  mac: { platform: 'mac', dir: 'mac' },
};

module.exports = { MOTIFS, CAPTURES, STORES };

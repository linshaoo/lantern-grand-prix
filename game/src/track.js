// track.js — the Moonlit Harbor circuit: segment-built pseudo-3D road with
// curves, hills, a narrow pier shortcut, item boxes, boost pads and scenery.
export const SEG_LEN = 200;          // world units per road segment
export const RUMBLE = 3;             // segments per colour band
export const ROAD_W = 2100;          // half-width of the tarmac
export const TOTAL_LAPS = 3;

const lastY = (segs) => (segs.length ? segs[segs.length - 1].p2.y : 0);

function addSegment(segs, curve, y, opts = {}) {
  const n = segs.length;
  segs.push({
    index: n,
    curve,
    p1: { y: lastY(segs), z: n * SEG_LEN },
    p2: { y, z: (n + 1) * SEG_LEN },
    sprites: opts.sprites || [],
    itemBoxes: opts.itemBoxes || [],   // lateral offsets of floating item crates
    boostPad: !!opts.boostPad,
    pier: !!opts.pier,                 // boardwalk shortcut: narrow, fast, risky
    banner: opts.banner || null,       // overhead banner text
    fog: 0, clip: 0, looped: false,
    screen: { x1: 0, y1: 0, w1: 0, x2: 0, y2: 0, w2: 0, scale: 0 },
  });
}

function addRoad(segs, enter, hold, leave, curve, dy, opts = {}) {
  const startY = lastY(segs);
  const total = enter + hold + leave;
  for (let n = 0; n < enter; n++)
    addSegment(segs, curve * (n / enter), startY + dy * easeInOut(n / total), opts);
  for (let n = 0; n < hold; n++)
    addSegment(segs, curve, startY + dy * easeInOut((enter + n) / total), opts);
  for (let n = 0; n < leave; n++)
    addSegment(segs, curve * (1 - n / leave), startY + dy * easeInOut((enter + hold + n) / total), opts);
}
const easeInOut = (t) => -(Math.cos(Math.PI * t) - 1) / 2;
const straight = (segs, n, opts) => addRoad(segs, n, n, n, 0, 0, opts);
const curveRoad = (segs, n, curve, dy, opts) => addRoad(segs, n, n, n, curve, dy, opts);
const hill = (segs, n, dy, opts) => addRoad(segs, n, n, n, 0, dy, opts);

// Scenery is attached after the road exists, by segment number.
function decorate(segs) {
  const kinds = ['lantern', 'lantern', 'pine', 'lantern', 'stall', 'pine'];
  for (let i = 8; i < segs.length; i += 2) {
    const seg = segs[i];
    if (seg.pier) {
      seg.sprites.push({ kind: 'pierPost', offset: -1.35 }, { kind: 'pierPost', offset: 1.35 });
      if (i % 6 === 0) seg.sprites.push({ kind: 'boat', offset: i % 12 === 0 ? -3.4 : 3.4 });
      continue;
    }
    seg.sprites.push({ kind: kinds[i % kinds.length], offset: -2.1 - (i % 3) * 0.35 });
    seg.sprites.push({ kind: kinds[(i + 3) % kinds.length], offset: 2.1 + (i % 4) * 0.3 });
    if (i % 24 === 0) seg.sprites.push({ kind: 'grandstand', offset: i % 48 === 0 ? -4.6 : 4.6 });
    if (i % 40 === 0) seg.sprites.push({ kind: 'bannerPole', offset: -1.7 }, { kind: 'bannerPole', offset: 1.7 });
  }
  // Item crates: three abreast so a kart must choose a line, four sets a lap.
  for (const at of [46, 128, 214, 302]) {
    if (segs[at]) segs[at].itemBoxes = [-0.62, 0, 0.62];
  }
  // Boost pads reward the brave line on the pier and the harbour straight.
  for (const at of [96, 97, 188, 189, 268, 269, 338, 339]) {
    if (segs[at]) segs[at].boostPad = true;
  }
  if (segs[4]) segs[4].banner = 'LANTERN GRAND PRIX';
  if (segs[150]) segs[150].banner = 'HARBOR HAIRPIN';
  if (segs[262]) segs[262].banner = 'PIER SHORTCUT — BOOST OR SWIM';
}

export function buildTrack() {
  const segs = [];
  straight(segs, 14);                       // start/finish straight, grid + banner
  curveRoad(segs, 14, 2, 600);              // gentle right up the lantern hill
  hill(segs, 12, -900);                     // crest and drop toward the water
  curveRoad(segs, 16, -4, 300);             // harbour hairpin (left)
  straight(segs, 10);
  curveRoad(segs, 14, 5, -500);             // fast right sweeper
  hill(segs, 12, 1100);                     // lighthouse climb
  curveRoad(segs, 12, -3, -1100);           // diving left
  straight(segs, 8, { pier: true });        // pier shortcut: narrow boardwalk
  curveRoad(segs, 10, 3, 0, { pier: true });
  straight(segs, 8, { pier: true });
  curveRoad(segs, 14, -5, 700);             // festival esses
  curveRoad(segs, 14, 5, -700);
  hill(segs, 12, 500);
  curveRoad(segs, 16, 4, -500);             // final right onto the straight
  straight(segs, 12);
  // Flatten the seam so the lap loops cleanly.
  const dy = -lastY(segs);
  for (let i = 0; i < segs.length; i++) {
    const t = i / segs.length;
    segs[i].p1.y += dy * t;
    segs[i].p2.y += dy * ((i + 1) / segs.length);
  }
  decorate(segs);
  return { segments: segs, length: segs.length * SEG_LEN };
}

export const findSegment = (track, z) =>
  track.segments[Math.floor(z / SEG_LEN) % track.segments.length];

// A schematic top-down outline for the minimap: the harbour circuit as a
// closed loop (start straight at the bottom, hairpin top-left, the pier
// shortcut jutting right), sampled once per segment so a racer's distance
// maps straight onto it.
const OUTLINE_SHAPE = [
  [0.30, 0.92], [0.55, 0.92], [0.78, 0.84], [0.86, 0.66], [0.72, 0.52],
  [0.80, 0.36], [0.95, 0.30], [0.92, 0.16], [0.70, 0.10], [0.52, 0.22],
  [0.38, 0.12], [0.18, 0.16], [0.10, 0.34], [0.24, 0.48], [0.12, 0.64],
  [0.16, 0.82],
];
export function trackOutline(track) {
  const pts = [];
  const n = track.segments.length;
  for (let i = 0; i < n; i++) {
    const t = (i / n) * OUTLINE_SHAPE.length;
    const a = OUTLINE_SHAPE[Math.floor(t) % OUTLINE_SHAPE.length];
    const b = OUTLINE_SHAPE[(Math.floor(t) + 1) % OUTLINE_SHAPE.length];
    const f = t - Math.floor(t);
    const smooth = f * f * (3 - 2 * f);
    pts.push({ x: a[0] + (b[0] - a[0]) * smooth, y: a[1] + (b[1] - a[1]) * smooth });
  }
  return pts;
}

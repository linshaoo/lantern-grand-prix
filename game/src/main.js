// main.js — Lantern Grand Prix: an original night-harbour kart racer.
// Eight karts, three laps, drifting for mini-boosts, item crates that hand
// comebacks to the back of the pack, a narrow pier shortcut with boost
// pads, and a finish you can cross first. Keyboard and mouse, offline.
import { buildTrack, findSegment, trackOutline, SEG_LEN, RUMBLE, ROAD_W, TOTAL_LAPS } from './track.js';
import { RACERS, drawKart, drawSmoke } from './karts.js';
import { ITEMS, drawItem, drawItemIcon, drawItemCrate } from './items.js';
import { drawSky, drawSprite } from './scenery.js';
import { KartAudio } from './audio.js';

const W = 960, H = 540;
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const SHOT = params.get('shot');

const CAM_H = 1080;
const CAM_DEPTH = 0.84;
const PLAYER_Z = CAM_H * CAM_DEPTH;
const DRAW_DIST = 96;
const MAX_SPEED = 11800;
const track = buildTrack();
const outline = trackOutline(track);
const audio = new KartAudio();

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const wrapZ = (z) => ((z % track.length) + track.length) % track.length;
const fmtTime = (t) => {
  const m = Math.floor(t / 60), s = t - m * 60;
  return `${m}:${s.toFixed(2).padStart(5, '0')}`;
};

const state = {
  mode: 'title',           // title | countdown | race | finished
  paused: false,
  time: 0,                 // animation clock
  raceTime: 0,
  countdown: 3.6,
  countShown: 4,
  message: '', messageUntil: 0,
  shake: 0,
  skyShift: 0,
  results: null,
  confetti: [],
  particles: [],
  inkSlicks: [],           // {dist, offset, born}
  seekers: [],             // {dist, offset, target}
  crateTaken: new Map(),   // "seg:idx" -> raceTime taken
};

const player = {
  dist: 0, x: 0.38, speed: 0, steer: 0,
  driftDir: 0, driftTime: 0, boostUntil: 0, boostKind: '',
  spinUntil: 0, shield: false, item: null, itemRouletteUntil: 0,
  finished: false, finishTime: 0, lap: 1, position: 6, offroad: false,
  bestLap: null, lapStart: 0,
};

const rivals = RACERS.slice(1).map((racer, i) => ({
  racer,
  dist: [1150, 1000, 700, 550, -450, -600, -950][i],
  offset: [-0.38, 0.38, -0.38, 0.38, -0.38, 0.38, -0.38][i],
  speed: 0, finished: false, finishTime: 0,
  wobble: i * 1.7, itemTimer: 6 + i * 3.1, flame: 0, spinUntil: 0, steerVis: 0,
}));

function say(text, seconds = 2.2) {
  state.message = text;
  state.messageUntil = state.time + seconds;
}

function resetRace() {
  state.mode = 'countdown';
  state.countdown = 3.6;
  state.countShown = 4;
  state.raceTime = 0;
  state.results = null;
  state.confetti = [];
  state.particles = [];
  state.inkSlicks = [];
  state.seekers = [];
  state.crateTaken.clear();
  Object.assign(player, {
    dist: 0, x: 0.38, speed: 0, driftDir: 0, driftTime: 0, boostUntil: 0,
    spinUntil: 0, shield: false, item: null, finished: false, finishTime: 0,
    lap: 1, position: 6, bestLap: null, lapStart: 0,
  });
  rivals.forEach((r, i) => {
    r.dist = [1150, 1000, 700, 550, -450, -600, -950][i];
    r.offset = [-0.38, 0.38, -0.38, 0.38, -0.38, 0.38, -0.38][i];
    r.speed = 0; r.finished = false; r.finishTime = 0;
    r.itemTimer = 6 + i * 3.1; r.flame = 0; r.spinUntil = 0;
  });
  say('Moonlit Harbor Circuit — 3 laps!', 3);
}

// ---------- input ----------
const keys = {};
let mouseSteer = 0, mouseSteerUntil = 0;
addEventListener('keydown', (e) => {
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
  keys[e.code] = true;
  audio.ensure();
  if (e.code === 'KeyM') { audio.muted = !audio.muted; say(audio.muted ? 'Sound off' : 'Sound on', 1.2); }
  if (e.code === 'KeyP' && state.mode === 'race') state.paused = !state.paused;
  if (e.code === 'KeyR') resetRace();
  if ((e.code === 'Enter' || e.code === 'Space') && state.mode === 'title') resetRace();
  else if ((e.code === 'Enter' || e.code === 'Space') && state.mode === 'finished') resetRace();
  else if (e.code === 'Space' && state.mode === 'race') useItem();
});
addEventListener('keyup', (e) => { keys[e.code] = false; });
canvas.addEventListener('pointermove', (e) => {
  const rect = canvas.getBoundingClientRect();
  mouseSteer = clamp(((e.clientX - rect.left) / rect.width - 0.5) * 2.4, -1, 1);
  mouseSteerUntil = state.time + 1.6;
});
canvas.addEventListener('pointerdown', () => {
  audio.ensure();
  if (state.mode === 'title' || state.mode === 'finished') resetRace();
  else if (state.mode === 'race') useItem();
});

const steerInput = () => {
  let s = 0;
  if (keys.ArrowLeft || keys.KeyA) s -= 1;
  if (keys.ArrowRight || keys.KeyD) s += 1;
  if (s === 0 && state.time < mouseSteerUntil && Math.abs(mouseSteer) > 0.14) s = mouseSteer;
  return s;
};
const throttleInput = () => (keys.ArrowUp || keys.KeyW) ? 1 : (keys.ArrowDown || keys.KeyS) ? -1 : 0;
const driftHeld = () => !!(keys.ShiftLeft || keys.ShiftRight || keys.KeyK);

// ---------- items ----------
function useItem() {
  if (!player.item || player.finished) return;
  const id = player.item;
  player.item = null;
  if (id === 'pepper') { startBoost(1.5, 'Ember Pepper!'); audio.boost(); }
  else if (id === 'triple') { startBoost(3.4, 'Triple Pepper — hold on!'); audio.boost(); }
  else if (id === 'shield') { player.shield = true; say('Bubble Shield up'); audio.pickup(); }
  else if (id === 'ink') {
    state.inkSlicks.push({ dist: player.dist - 500, offset: player.x, born: state.raceTime });
    say('Ink Slick dropped');
  } else if (id === 'seeker') {
    const ahead = rivals.filter((r) => r.dist > player.dist && !r.finished)
      .sort((a, b) => a.dist - b.dist)[0];
    state.seekers.push({ dist: player.dist + 400, offset: player.x, target: ahead || null });
    say(ahead ? `Seeker Lantern away — hunting ${ahead.racer.name}!` : 'Seeker Lantern away!');
    audio.boost();
  }
}
function startBoost(seconds, label) {
  player.boostUntil = Math.max(player.boostUntil, state.raceTime + seconds);
  if (label) say(label, 1.6);
}
function spinOut(who, label) {
  if (who === player && player.shield) {
    player.shield = false;
    say('Shield saved you!');
    audio.pickup();
    return;
  }
  who.spinUntil = state.raceTime + 1.15;
  if (who === player) { say(label || 'Spun out!', 1.8); state.shake = 0.5; audio.spin(); }
  else say(`${who.racer.name} spins out!`, 1.8);
}

// ---------- simulation ----------
function update(dt) {
  state.time += dt;
  state.shake = Math.max(0, state.shake - dt * 1.4);
  updateParticles(dt);
  if (state.paused || SHOT) return;

  if (state.mode === 'countdown') {
    state.countdown -= dt;
    const shown = Math.ceil(state.countdown - 0.6);
    if (shown !== state.countShown && shown >= 0) {
      state.countShown = shown;
      audio.count(shown === 0);
      if (shown === 0) say('GO!', 1.2);
    }
    if (state.countdown <= 0.6) state.mode = 'race';
    // revving on the grid
    player.speed = throttleInput() > 0 ? Math.min(player.speed + 9000 * dt, 2600) : Math.max(0, player.speed - 6000 * dt);
    return;
  }
  if (state.mode !== 'race' && state.mode !== 'finished') return;

  state.raceTime += dt;
  const seg = findSegment(track, wrapZ(player.dist + PLAYER_Z));
  const speedRatio = player.speed / MAX_SPEED;
  const spinning = state.raceTime < player.spinUntil;
  const boosting = state.raceTime < player.boostUntil;

  if (!player.finished) {
    const steer = spinning ? 0 : steerInput();
    player.steer = lerp(player.steer, steer, Math.min(1, dt * 10));
    const dx = dt * 2.35 * Math.min(1, speedRatio + 0.12);
    // drifting: hold Shift into a turn, release for the mini-boost
    if (!spinning && driftHeld() && steer !== 0 && speedRatio > 0.42) {
      if (player.driftDir === 0) { player.driftDir = Math.sign(steer); player.driftTime = 0; }
      player.driftTime += dt;
      player.x += player.driftDir * dx * 1.55;
      spawnSmoke();
    } else {
      if (player.driftDir !== 0) {
        if (player.driftTime > 1.5) { startBoost(1.1, 'Super drift boost!'); audio.boost(); }
        else if (player.driftTime > 0.65) { startBoost(0.6, 'Drift boost!'); audio.boost(); }
        player.driftDir = 0; player.driftTime = 0;
      }
      player.x += steer * dx;
    }
    // centrifugal push out of curves
    player.x -= seg.curve * speedRatio * dt * 0.52;
    player.x = clamp(player.x, -2.7, 2.7);

    const roadHalf = seg.pier ? 0.62 : 1;
    player.offroad = Math.abs(player.x) > roadHalf;
    const topSpeed = boosting ? MAX_SPEED * 1.42 : MAX_SPEED;
    if (spinning) player.speed = Math.max(MAX_SPEED * 0.14, player.speed - 15000 * dt);
    else if (boosting) player.speed = Math.min(topSpeed, player.speed + 9000 * dt);
    else if (throttleInput() > 0) player.speed = Math.min(topSpeed, player.speed + 5400 * dt);
    else if (throttleInput() < 0) player.speed = Math.max(0, player.speed - 9500 * dt);
    else player.speed = Math.max(0, player.speed - 2400 * dt);
    if (player.offroad && !boosting)
      player.speed = Math.max(Math.min(player.speed, MAX_SPEED * 0.36), player.speed - 7500 * dt);
    if (seg.boostPad && Math.abs(player.x) < 0.85 && speedRatio > 0.3 && !spinning) {
      if (state.raceTime >= player.boostUntil) { startBoost(0.95, 'Boost pad!'); audio.boost(); }
      else player.boostUntil = Math.max(player.boostUntil, state.raceTime + 0.5);
    }
  } else {
    player.speed = Math.max(0, player.speed - 3000 * dt);
  }

  const prevDist = player.dist;
  player.dist += player.speed * dt;
  state.skyShift += seg.curve * speedRatio * dt * 0.35;
  checkLap(prevDist);
  checkPickupsAndHazards(seg);
  updateRivals(dt);
  updateSeekers(dt);
  updatePositions();
  audio.engine(clamp(player.speed / (MAX_SPEED * 1.42), 0, 1), player.driftDir !== 0);
}

function checkLap(prevDist) {
  const lapBefore = Math.floor(prevDist / track.length);
  const lapNow = Math.floor(player.dist / track.length);
  player.lap = Math.min(TOTAL_LAPS, lapNow + 1);
  if (lapNow > lapBefore && !player.finished) {
    const lapTime = state.raceTime - player.lapStart;
    player.lapStart = state.raceTime;
    if (lapNow >= 1) player.bestLap = player.bestLap === null ? lapTime : Math.min(player.bestLap, lapTime);
    if (lapNow >= TOTAL_LAPS) finishRace();
    else if (lapNow === TOTAL_LAPS - 1) { say('FINAL LAP!', 2.4); audio.lap(); }
    else { say(`Lap ${lapNow + 1} — ${fmtTime(lapTime)}`, 2.4); audio.lap(); }
  }
}

function finishRace() {
  player.finished = true;
  player.finishTime = state.raceTime;
  state.mode = 'finished';
  const order = standings();
  state.results = order;
  const place = order.findIndex((e) => e.isPlayer) + 1;
  say(place === 1 ? 'YOU WIN THE LANTERN CUP!' : `Finished ${place}${['st', 'nd', 'rd'][place - 1] || 'th'}!`, 5);
  audio.fanfare();
  for (let i = 0; i < 160; i++) {
    state.confetti.push({
      x: Math.random() * W, y: -20 - Math.random() * 240,
      vx: (Math.random() - 0.5) * 60, vy: 90 + Math.random() * 130,
      rot: Math.random() * 6.28, vr: (Math.random() - 0.5) * 9,
      color: ['#ffb703', '#ef476f', '#4cc9f0', '#06d6a0', '#ffd166'][i % 5],
    });
  }
}

function standings() {
  const all = [
    { name: 'YOU', dist: player.dist, isPlayer: true, finishTime: player.finishTime, color: RACERS[0].body },
    ...rivals.map((r) => ({ name: r.racer.name, dist: r.dist, isPlayer: false, finishTime: r.finishTime, color: r.racer.body })),
  ];
  return all.sort((a, b) => {
    const af = a.finishTime > 0, bf = b.finishTime > 0;
    if (af && bf) return a.finishTime - b.finishTime;
    if (af !== bf) return af ? -1 : 1;
    return b.dist - a.dist;
  });
}
function updatePositions() {
  player.position = standings().findIndex((e) => e.isPlayer) + 1;
}

function checkPickupsAndHazards(seg) {
  if (player.finished) return;
  const z = wrapZ(player.dist + PLAYER_Z * 0.4);
  const here = findSegment(track, z);
  here.itemBoxes.forEach((offset, idx) => {
    const key = `${here.index}:${idx}`;
    const takenAt = state.crateTaken.get(key);
    if (takenAt !== undefined && state.raceTime - takenAt < 9) return;
    if (Math.abs(player.x - offset) < 0.34 && !player.item && state.raceTime >= player.itemRouletteUntil) {
      state.crateTaken.set(key, state.raceTime);
      player.itemRouletteUntil = state.raceTime + 0.85;
      player.pendingItem = drawItem(player.position);
      audio.pickup();
      say('Item crate!', 1);
    }
  });
  if (player.pendingItem && state.raceTime >= player.itemRouletteUntil) {
    player.item = player.pendingItem;
    player.pendingItem = null;
    say(`${ITEMS[player.item].label} — SPACE to use`, 2);
  }
  for (const ink of state.inkSlicks) {
    if (Math.abs(player.dist - ink.dist) < 240 && Math.abs(player.x - ink.offset) < 0.36
        && state.raceTime >= player.spinUntil && state.raceTime - ink.born > 1.2) {
      ink.dist = -1e9;
      spinOut(player, 'Ink Slick! Spun out!');
    }
  }
  // rival contact
  for (const r of rivals) {
    const dz = r.dist - player.dist;
    if (Math.abs(dz) < 300 && Math.abs(r.offset - player.x) < 0.44) {
      if (state.raceTime < player.boostUntil && dz > 0 && state.raceTime >= r.spinUntil) {
        spinOut(r);
        player.speed *= 0.94;
      } else if (dz > 0) {
        player.speed = Math.min(player.speed, r.speed * 0.93);
        player.x += (player.x < r.offset ? -1 : 1) * 0.012;
        if (state.shake <= 0) { state.shake = 0.18; audio.bump(); }
      }
    }
  }
}

function updateRivals(dt) {
  for (const r of rivals) {
    const segAhead = findSegment(track, wrapZ(r.dist + SEG_LEN * 14));
    const spinning = state.raceTime < r.spinUntil;
    let target = MAX_SPEED * r.racer.skill;
    target *= 1 - Math.min(0.30, Math.abs(segAhead.curve) * 0.045);
    // gentle rubber-banding keeps the pack honest but beatable
    const gap = r.dist - player.dist;
    if (!player.finished) {
      if (gap > 5200) target *= 0.965;
      else if (gap < -5200) target *= 1.035;
    }
    if (spinning) target = MAX_SPEED * 0.13;
    r.flame = Math.max(0, r.flame - dt);
    if (r.flame > 0) target = MAX_SPEED * 1.3;
    r.speed += clamp(target - r.speed, -9000 * dt, 4600 * dt);
    r.dist += r.speed * dt;
    // racing line + a little personality
    const line = clamp(-segAhead.curve * 0.13, -0.62, 0.62);
    const want = clamp(line + Math.sin(state.raceTime * 0.55 + r.wobble) * 0.34, -0.8, 0.8);
    r.steerVis = clamp((want - r.offset) * 2.2, -1, 1);
    r.offset += clamp(want - r.offset, -dt * 0.85, dt * 0.85);
    if (!r.finished && r.dist >= TOTAL_LAPS * track.length) {
      r.finished = true;
      r.finishTime = state.raceTime;
    }
    // rivals use items too: boosts you can see, ink you must dodge
    r.itemTimer -= dt;
    if (r.itemTimer <= 0 && !r.finished && state.mode === 'race') {
      r.itemTimer = 9 + Math.random() * 9;
      if (r.dist > player.dist && Math.random() < 0.55) {
        state.inkSlicks.push({ dist: r.dist - 420, offset: r.offset, born: state.raceTime });
        if (r.dist - player.dist < 7000) say(`${r.racer.name} dropped an Ink Slick!`, 1.6);
      } else {
        r.flame = 1.4;
      }
    }
    for (const ink of state.inkSlicks) {
      if (Math.abs(r.dist - ink.dist) < 220 && Math.abs(r.offset - ink.offset) < 0.34
          && state.raceTime >= r.spinUntil && state.raceTime - ink.born > 1.2) {
        ink.dist = -1e9;
        spinOut(r);
      }
    }
  }
  state.inkSlicks = state.inkSlicks.filter((i) => i.dist > player.dist - 9000);
}

function updateSeekers(dt) {
  for (const s of state.seekers) {
    s.dist += MAX_SPEED * 1.55 * dt;
    if (s.target && !s.target.finished) {
      s.offset += clamp(s.target.offset - s.offset, -dt * 2.4, dt * 2.4);
      if (s.dist >= s.target.dist - 160) {
        spinOut(s.target);
        burst(s.offset, s.dist);
        s.dist = Infinity;
      }
    } else if (s.dist > player.dist + track.length * 0.4) s.dist = Infinity;
  }
  state.seekers = state.seekers.filter((s) => Number.isFinite(s.dist));
}

function spawnSmoke() {
  state.particles.push({
    kind: 'smoke', x: W / 2 + (player.driftDir * 62) + (Math.random() - 0.5) * 26,
    y: H - 62 + Math.random() * 14, vx: -player.driftDir * 130, vy: -46,
    r: 9 + Math.random() * 12, life: 0.55, maxLife: 0.55,
  });
}
function burst(offset, dist) {
  for (let i = 0; i < 26; i++) {
    state.particles.push({
      kind: 'spark', x: W / 2 + offset * 190, y: H * 0.42,
      vx: (Math.random() - 0.5) * 340, vy: (Math.random() - 0.7) * 300,
      r: 3 + Math.random() * 4, life: 0.6, maxLife: 0.6,
    });
  }
}
function updateParticles(dt) {
  for (const p of state.particles) {
    p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt;
    if (p.kind === 'smoke') p.r += 34 * dt;
    if (p.kind === 'spark') p.vy += 520 * dt;
  }
  state.particles = state.particles.filter((p) => p.life > 0);
  for (const c of state.confetti) {
    c.x += c.vx * dt; c.y += c.vy * dt; c.rot += c.vr * dt;
    if (c.y > H + 24) { c.y = -24; c.x = Math.random() * W; }
  }
}

// ---------- renderer + shot scenes + main loop ----------
import { createRenderer } from './render.js';
const renderer = createRenderer({
  ctx, W, H, track, outline, state, player, rivals,
  CAM_H, CAM_DEPTH, PLAYER_Z, DRAW_DIST, MAX_SPEED, standings,
});

// Deterministic scenes for screenshots (?shot=grid|race|item|finish):
// real game state, frozen mid-action, exactly as a player would see it.
function setupShot(name) {
  resetRace();
  state.message = ''; state.messageUntil = 0;
  if (name === 'grid') {
    state.mode = 'countdown';
    state.countdown = 2.6; state.countShown = 3;
    player.speed = 0;
    say('Moonlit Harbor Circuit — 3 laps!', 99);
  } else if (name === 'race') {
    state.mode = 'race'; state.raceTime = 47.3;
    player.dist = track.length + 14200; player.lap = 2; player.lapStart = 31;
    player.x = -0.28; player.speed = MAX_SPEED * 0.93; player.steer = -0.5;
    player.item = 'seeker'; player.position = 3;
    const gaps = [2600, 1250, -1500, -2900, -4300, -6100, -8200];
    rivals.forEach((r, i) => {
      r.dist = player.dist + gaps[i];
      r.offset = [-0.35, 0.42, 0.3, -0.5, 0.15, -0.3, 0.5][i];
      r.speed = MAX_SPEED * 0.92;
    });
    state.inkSlicks.push({ dist: player.dist + 5200, offset: 0.1, born: 0 });
    say('Lap 2 — Seeker Lantern ready!', 99);
  } else if (name === 'item') {
    state.mode = 'race'; state.raceTime = 83.6;
    player.dist = track.length * 2 + 26800; player.lap = 3; player.lapStart = 62;
    player.x = 0.22; player.speed = MAX_SPEED * 1.34; player.steer = 0.45;
    player.boostUntil = state.raceTime + 2; player.shield = true; player.position = 2;
    player.driftDir = 1; player.driftTime = 1.62;
    const gaps = [1900, -1100, -2600, -4100, -5800, -7600, -9800];
    rivals.forEach((r, i) => {
      r.dist = player.dist + gaps[i];
      r.offset = [0.18, -0.45, 0.4, -0.2, 0.5, -0.5, 0.1][i];
      r.speed = MAX_SPEED * 0.95;
      if (i === 0) r.spinUntil = state.raceTime + 0.8;
    });
    state.seekers.push({ dist: player.dist + 1500, offset: 0.16, target: rivals[0] });
    say('FINAL LAP — Seeker away!', 99);
  } else if (name === 'finish') {
    state.mode = 'race'; state.raceTime = 96.42;
    player.dist = TOTAL_LAPS * track.length - 900;
    player.lap = 3; player.speed = MAX_SPEED * 1.18; player.steer = 0.1;
    player.boostUntil = state.raceTime + 2; player.position = 1;
    player.bestLap = 30.84;
    const gaps = [-1750, -3100, -4600, -6200, -7900, -9700, -11800];
    rivals.forEach((r, i) => {
      r.dist = player.dist + gaps[i];
      r.offset = [-0.4, 0.45, -0.15, 0.5, -0.5, 0.2, -0.3][i];
      r.speed = MAX_SPEED * 0.94;
    });
    finishRace();
    state.message = ''; state.messageUntil = 0;
    // scatter confetti through the frame for the still
    state.confetti.forEach((c, i) => { c.y = (i * 67) % H; });
  }
  updatePositions();
  if (name === 'race') player.position = 3;
  if (name === 'item') player.position = 2;
  if (name === 'finish') player.position = 1;
}
if (SHOT) setupShot(SHOT);

let lastTs = performance.now();
function frame(ts) {
  const dt = Math.min(0.05, (ts - lastTs) / 1000);
  lastTs = ts;
  update(dt);
  renderer.render();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

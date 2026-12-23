// render.js — pseudo-3D road projection and everything drawn on it:
// tarmac, rumble strips, boost pads, banners, crates, ink, seekers,
// rival karts, the player's kart, HUD, minimap and overlays.
import { SEG_LEN, RUMBLE, ROAD_W, TOTAL_LAPS, findSegment } from './track.js';
import { RACERS, drawKart, drawSmoke } from './karts.js';
import { ITEMS, drawItemIcon, drawItemCrate } from './items.js';
import { drawSky, drawSprite } from './scenery.js';

export function createRenderer(env) {
  const { ctx, W, H, track, outline, state, player, rivals, CAM_H, CAM_DEPTH, PLAYER_Z, DRAW_DIST, MAX_SPEED } = env;
  const wrapZ = (z) => ((z % track.length) + track.length) % track.length;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const fmtTime = (t) => `${Math.floor(t / 60)}:${(t % 60).toFixed(2).padStart(5, '0')}`;

  function project(p, camX, camY, camZ) {
    const dz = Math.max(1, p.z - camZ);
    const scale = CAM_DEPTH / dz;
    return {
      scale,
      x: W / 2 + scale * (p.x - camX) * (W / 2),
      y: H / 2 - scale * (p.y - camY) * (H / 2),
      w: scale * ROAD_W * (W / 2),
    };
  }

  function polygon(x1, y1, x2, y2, x3, y3, x4, y4, color) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.lineTo(x3, y3); ctx.lineTo(x4, y4);
    ctx.closePath(); ctx.fill();
  }

  function renderRoad() {
    ctx.fillStyle = '#12402a';
    ctx.fillRect(0, H * 0.52, W, H * 0.48);
    const camDist = player.dist - PLAYER_Z;
    const baseSeg = findSegment(track, wrapZ(camDist));
    const basePct = (wrapZ(camDist) % SEG_LEN) / SEG_LEN;
    const playerSeg = findSegment(track, wrapZ(player.dist));
    const playerPct = (wrapZ(player.dist) % SEG_LEN) / SEG_LEN;
    const playerY = playerSeg.p1.y + (playerSeg.p2.y - playerSeg.p1.y) * playerPct;
    const camY = playerY + CAM_H;
    const camZ = wrapZ(camDist);
    let x = 0, dx = -(baseSeg.curve * basePct);
    let maxY = H;
    const drawn = [];
    for (let n = 0; n < DRAW_DIST; n++) {
      const seg = track.segments[(baseSeg.index + n) % track.segments.length];
      seg.looped = seg.index < baseSeg.index;
      seg.fog = Math.pow(n / DRAW_DIST, 2) * 0.82;
      seg.clip = maxY;
      const zOff = seg.looped ? track.length : 0;
      const p1 = project({ x: x, y: seg.p1.y, z: seg.p1.z + zOff }, player.x * ROAD_W, camY, camZ);
      const p2 = project({ x: x + dx, y: seg.p2.y, z: seg.p2.z + zOff }, player.x * ROAD_W, camY, camZ);
      x += dx; dx += seg.curve;
      seg.screen = { x1: p1.x, y1: p1.y, w1: p1.w, x2: p2.x, y2: p2.y, w2: p2.w, scale: p1.scale, camX: x };
      if (p1.y >= maxY || p2.y >= p1.y) continue;
      drawSegment(seg, p1, p2);
      maxY = p1.y;
      drawn.push(seg);
    }
    // far to near: scenery, crates, ink, seekers, rivals
    for (let n = drawn.length - 1; n >= 0; n--) {
      const seg = drawn[n];
      drawSegmentObjects(seg);
    }
  }

  function drawSegment(seg, p1, p2) {
    const band = Math.floor(seg.index / RUMBLE) % 2 === 0;
    const pier = seg.pier;
    // ground / water
    ctx.fillStyle = pier ? (band ? '#123a6e' : '#0f3263') : (band ? '#14532d' : '#175c33');
    if (!pier && seg.index % 48 < 24) ctx.fillStyle = band ? '#134e4a' : '#155e56';
    ctx.fillRect(0, p2.y, W, p1.y - p2.y + 1);
    if (pier) { // moonlight glitter on the water
      ctx.fillStyle = 'rgba(255,225,160,0.20)';
      const gx = (seg.index * 137) % W;
      ctx.fillRect(gx, p2.y + (p1.y - p2.y) * 0.4, 26, Math.max(1, (p1.y - p2.y) * 0.16));
    }
    const w1 = p1.w * (pier ? 0.66 : 1), w2 = p2.w * (pier ? 0.66 : 1);
    const r1 = w1 * 0.14, r2 = w2 * 0.14;
    // rumble strips / pier edge
    polygon(p1.x - w1 - r1, p1.y, p1.x - w1, p1.y, p2.x - w2, p2.y, p2.x - w2 - r2, p2.y,
      pier ? '#8a5a3b' : (band ? '#d64550' : '#f4f1de'));
    polygon(p1.x + w1 + r1, p1.y, p1.x + w1, p1.y, p2.x + w2, p2.y, p2.x + w2 + r2, p2.y,
      pier ? '#8a5a3b' : (band ? '#d64550' : '#f4f1de'));
    // tarmac / boardwalk planks
    polygon(p1.x - w1, p1.y, p1.x + w1, p1.y, p2.x + w2, p2.y, p2.x - w2, p2.y,
      pier ? (band ? '#a47148' : '#96683f') : (band ? '#3d4157' : '#434861'));
    if (pier && band) {
      ctx.strokeStyle = 'rgba(70,45,25,0.55)';
      ctx.lineWidth = Math.max(1, (p1.y - p2.y) * 0.22);
      ctx.beginPath(); ctx.moveTo(p1.x - w1, p1.y); ctx.lineTo(p1.x + w1, p1.y); ctx.stroke();
    }
    // start/finish checker band
    if (seg.index === 2 || seg.index === 3) {
      const cells = 10;
      for (let i = 0; i < cells; i++) {
        const t0 = i / cells, t1 = (i + 1) / cells;
        polygon(
          p1.x - w1 + 2 * w1 * t0, p1.y, p1.x - w1 + 2 * w1 * t1, p1.y,
          p2.x - w2 + 2 * w2 * t1, p2.y, p2.x - w2 + 2 * w2 * t0, p2.y,
          (i + seg.index) % 2 ? '#f8f9fa' : '#15172b');
      }
    }
    // lane lines
    if (!pier && band) {
      for (const lane of [-0.34, 0.34]) {
        const lw1 = Math.max(1, w1 * 0.018), lw2 = Math.max(1, w2 * 0.018);
        polygon(p1.x + lane * w1 - lw1, p1.y, p1.x + lane * w1 + lw1, p1.y,
          p2.x + lane * w2 + lw2, p2.y, p2.x + lane * w2 - lw2, p2.y, 'rgba(255,240,200,0.75)');
      }
    }
    // boost pad chevrons
    if (seg.boostPad) {
      const pulse = 0.65 + 0.35 * Math.sin(state.time * 9 + seg.index);
      ctx.fillStyle = `rgba(76,201,240,${pulse})`;
      for (const lane of [-0.45, 0, 0.45]) {
        polygon(p1.x + (lane - 0.16) * w1, p1.y, p1.x + lane * w1, p1.y - (p1.y - p2.y) * 0.9,
          p1.x + (lane + 0.16) * w1, p1.y, p1.x + lane * w1, p1.y - (p1.y - p2.y) * 0.45,
          ctx.fillStyle);
      }
    }
    // fog toward the horizon
    if (seg.fog > 0.02) {
      ctx.fillStyle = `rgba(38,44,92,${seg.fog * 0.75})`;
      ctx.fillRect(0, p2.y, W, p1.y - p2.y + 1);
    }
  }

  function screenFor(dist, offset) {
    // project a world point given by race distance + lateral offset
    const camDist = player.dist - PLAYER_Z;
    const rel = dist - camDist;
    if (rel < 260 || rel > DRAW_DIST * SEG_LEN) return null;
    const seg = findSegment(track, wrapZ(dist));
    const pct = (wrapZ(dist) % SEG_LEN) / SEG_LEN;
    const worldY = seg.p1.y + (seg.p2.y - seg.p1.y) * pct;
    const playerSeg = findSegment(track, wrapZ(player.dist));
    const playerPct = (wrapZ(player.dist) % SEG_LEN) / SEG_LEN;
    const playerY = playerSeg.p1.y + (playerSeg.p2.y - playerSeg.p1.y) * playerPct;
    // lateral curve displacement: reuse the drawn segment's centre if present
    const baseSeg = findSegment(track, wrapZ(camDist));
    let x = 0, dx = -(baseSeg.curve * ((wrapZ(camDist) % SEG_LEN) / SEG_LEN));
    let centreX = 0, steps = Math.floor(rel / SEG_LEN) + 1;
    for (let n = 0; n < steps; n++) {
      const s = track.segments[(baseSeg.index + n) % track.segments.length];
      centreX = x; x += dx; dx += s.curve;
    }
    const camZ = wrapZ(camDist);
    const z = wrapZ(dist) + (wrapZ(dist) < camZ ? track.length : 0);
    const p = project({ x: centreX, y: worldY, z }, player.x * ROAD_W, playerY + CAM_H, camZ);
    return { x: p.x + offset * p.w, y: p.y, scale: p.scale, w: p.w };
  }

  function drawSegmentObjects(seg) {
    const s = seg.screen;
    const unit = s.scale * (W / 2);
    ctx.save();
    ctx.beginPath(); ctx.rect(0, 0, W, seg.clip); ctx.clip();
    for (const spr of seg.sprites) {
      const sx = s.x1 + spr.offset * s.w1;
      if (sx < -260 || sx > W + 260) continue;
      drawSprite(ctx, spr.kind, sx, s.y1, unit, state.time, seg.index);
    }
    // overhead banner
    if (seg.banner && s.w > 26) {
      const bw = s.w * 2.5, bh = Math.max(10, s.w * 0.34);
      const bx = s.x1 - bw / 2, by = s.y1 - 2900 * unit - bh;
      ctx.fillStyle = '#1b2450';
      ctx.fillRect(bx, by, bw, bh);
      ctx.strokeStyle = '#ffd166'; ctx.lineWidth = Math.max(1.5, bh * 0.06);
      ctx.strokeRect(bx, by, bw, bh);
      ctx.fillStyle = '#ffd166';
      ctx.font = `900 ${bh * 0.52}px system-ui, sans-serif`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(seg.banner, s.x1, by + bh / 2 + 1);
      for (let i = 0; i <= 10; i++) { // bunting
        ctx.fillStyle = ['#ef476f', '#ffb703', '#4cc9f0', '#06d6a0'][i % 4];
        const tx = bx + (bw / 10) * i;
        ctx.beginPath();
        ctx.moveTo(tx, by + bh); ctx.lineTo(tx + bw / 10, by + bh);
        ctx.lineTo(tx + bw / 20, by + bh + bh * 0.42);
        ctx.closePath(); ctx.fill();
      }
    }
    // item crates
    seg.itemBoxes.forEach((offset, idx) => {
      const takenAt = state.crateTaken.get(`${seg.index}:${idx}`);
      if (takenAt !== undefined && state.raceTime - takenAt < 9) return;
      const size = clamp(560 * unit, 0, 92);
      if (size < 5) return;
      drawItemCrate(ctx, s.x1 + offset * s.w1, s.y1 - 620 * unit, size, state.time, seg.index + idx * 2);
    });
    ctx.restore();
  }

  function drawWorldActors() {
    const actors = [];
    for (const ink of state.inkSlicks) actors.push({ kind: 'ink', dist: ink.dist, offset: ink.offset });
    for (const sk of state.seekers) actors.push({ kind: 'seeker', dist: sk.dist, offset: sk.offset });
    for (const r of rivals) actors.push({ kind: 'rival', dist: r.dist, offset: r.offset, rival: r });
    actors.sort((a, b) => b.dist - a.dist);
    for (const a of actors) {
      if (a.kind === 'rival' && a.dist < player.dist - 160) continue;
      const p = screenFor(a.dist, a.offset);
      if (!p) continue;
      const unit = p.scale * (W / 2);
      if (a.kind === 'ink') {
        const w = clamp(760 * unit, 0, 150);
        if (w < 4) continue;
        ctx.fillStyle = 'rgba(24,20,64,0.92)';
        ctx.beginPath(); ctx.ellipse(p.x, p.y, w / 2, w * 0.16, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = 'rgba(142,202,230,0.65)';
        ctx.beginPath(); ctx.ellipse(p.x - w * 0.14, p.y - w * 0.03, w * 0.16, w * 0.05, -0.3, 0, Math.PI * 2); ctx.fill();
      } else if (a.kind === 'seeker') {
        const size = clamp(620 * unit, 8, 84);
        drawItemIcon(ctx, 'seeker', p.x, p.y - 700 * unit, size);
      } else {
        const r = a.rival;
        const w = clamp(450 * unit, 0, 260);
        if (w < 7) continue;
        const spinning = state.raceTime < r.spinUntil;
        drawKart(ctx, p.x, p.y, w, r.racer, {
          steer: r.steerVis,
          flame: r.flame > 0 ? 1 : (r.speed > MAX_SPEED * 0.75 ? 0.35 : 0),
          spin: spinning ? (r.spinUntil - state.raceTime) * 9 : 0,
          name: a.dist - player.dist > 850 && a.dist - player.dist < 9000 ? r.racer.name : null,
          time: state.time,
        });
      }
    }
  }

  function drawPlayer() {
    const speedRatio = player.speed / MAX_SPEED;
    const bounce = Math.sin(state.time * 31) * speedRatio * 2.2;
    const x = W / 2 + player.steer * 26 + (player.driftDir * -14);
    const y = H - 26 + bounce;
    const spinning = state.raceTime < player.spinUntil;
    const boosting = state.raceTime < player.boostUntil;
    // speed lines while boosting
    if (boosting) {
      ctx.strokeStyle = 'rgba(255,255,255,0.35)';
      ctx.lineWidth = 3;
      for (let i = 0; i < 14; i++) {
        const a = (i / 14) * Math.PI * 2 + state.time * 2;
        const r0 = 190 + (i % 3) * 60, r1 = r0 + 70;
        ctx.beginPath();
        ctx.moveTo(W / 2 + Math.cos(a) * r0, H / 2 + Math.sin(a) * r0 * 0.62);
        ctx.lineTo(W / 2 + Math.cos(a) * r1, H / 2 + Math.sin(a) * r1 * 0.62);
        ctx.stroke();
      }
    }
    drawKart(ctx, x, y, 196, RACERS[0], {
      steer: player.steer,
      flame: boosting ? 1 : speedRatio > 0.72 ? 0.4 : 0.12,
      braking: false,
      shield: player.shield,
      spin: spinning ? (player.spinUntil - state.raceTime) * 9 : 0,
      time: state.time,
    });
    if (player.driftDir !== 0) {
      const charge = clamp(player.driftTime / 1.5, 0, 1);
      ctx.fillStyle = 'rgba(8,12,32,0.7)';
      ctx.fillRect(x - 62, y + 8, 124, 12);
      ctx.fillStyle = charge >= 1 ? '#fb8500' : charge > 0.43 ? '#4cc9f0' : '#ffd166';
      ctx.fillRect(x - 59, y + 11, 118 * charge, 6);
      ctx.fillStyle = '#fff';
      ctx.font = '700 11px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(charge >= 1 ? 'SUPER BOOST READY' : 'DRIFT CHARGE', x, y + 36);
    }
  }

  function panel(x, y, w, h, alpha = 0.62) {
    ctx.fillStyle = `rgba(8,12,32,${alpha})`;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 14);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,209,102,0.5)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }

  function drawHUD() {
    if (state.mode === 'title') return;
    // position + lap, top left
    panel(18, 16, 196, 92);
    ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = '#ffd166';
    ctx.font = '900 52px system-ui, sans-serif';
    const suffix = ['st', 'nd', 'rd'][player.position - 1] || 'th';
    ctx.fillText(`${player.position}${suffix}`, 34, 74);
    ctx.fillStyle = '#fff';
    ctx.font = '800 19px system-ui, sans-serif';
    ctx.fillText(`LAP ${player.lap}/${TOTAL_LAPS}`, 132, 52);
    ctx.font = '600 15px system-ui, sans-serif';
    ctx.fillStyle = '#c9d4ff';
    ctx.fillText(fmtTime(state.raceTime), 132, 78);
    if (player.bestLap) ctx.fillText(`best ${fmtTime(player.bestLap)}`, 132, 97);
    // item slot, top right
    panel(W - 214, 16, 196, 92);
    ctx.fillStyle = '#c9d4ff';
    ctx.font = '800 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('ITEM  [SPACE]', W - 116, 38);
    if (player.pendingItem) {
      const ids = Object.keys(ITEMS);
      const flick = ids[Math.floor(state.time * 14) % ids.length];
      drawItemIcon(ctx, flick, W - 116, 74, 44);
    } else if (player.item) {
      drawItemIcon(ctx, player.item, W - 158, 74, 46);
      ctx.fillStyle = '#fff';
      ctx.font = '800 15px system-ui, sans-serif';
      ctx.textAlign = 'left';
      const words = ITEMS[player.item].label.split(' ');
      words.forEach((word, i) => ctx.fillText(word, W - 122, 68 + i * 19));
    } else {
      ctx.fillStyle = 'rgba(255,255,255,0.4)';
      ctx.font = '700 15px system-ui, sans-serif';
      ctx.fillText('drive through a ? crate', W - 116, 78);
    }
    if (player.shield) {
      ctx.fillStyle = '#4cc9f0';
      ctx.font = '800 13px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('SHIELD UP', W - 116, 102);
    }
    drawMinimap();
    drawSpeedometer();
    drawStandingsStrip();
    // centre message
    if (state.message && state.time < state.messageUntil) {
      ctx.font = '900 34px system-ui, sans-serif';
      const tw = ctx.measureText(state.message).width;
      panel(W / 2 - tw / 2 - 24, 84, tw + 48, 54, 0.55);
      ctx.fillStyle = '#fff';
      ctx.textAlign = 'center';
      ctx.fillText(state.message, W / 2, 122);
    }
    if (state.mode === 'countdown') {
      const shown = Math.ceil(state.countdown - 0.6);
      ctx.font = '900 130px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = shown <= 0 ? '#06d6a0' : '#ffd166';
      ctx.strokeStyle = 'rgba(8,12,32,0.85)'; ctx.lineWidth = 10;
      const label = shown <= 0 ? 'GO!' : String(shown);
      ctx.strokeText(label, W / 2, H * 0.44);
      ctx.fillText(label, W / 2, H * 0.44);
      ctx.font = '700 19px system-ui, sans-serif';
      ctx.fillStyle = '#fff';
      ctx.fillText('Hold W to rev — release clean for a fast start', W / 2, H * 0.44 + 42);
    }
    if (state.paused) {
      ctx.fillStyle = 'rgba(6,8,24,0.55)';
      ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = '#fff';
      ctx.font = '900 54px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('PAUSED', W / 2, H / 2);
      ctx.font = '600 18px system-ui, sans-serif';
      ctx.fillText('P to resume · R to restart', W / 2, H / 2 + 38);
    }
  }

  function drawStandingsStrip() {
    const order = env.standings();
    const x0 = W / 2 - 252, y = 14;
    panel(x0, y, 504, 58, 0.5);
    order.forEach((e, i) => {
      const cx = x0 + 34 + i * 62;
      ctx.fillStyle = e.color;
      ctx.beginPath(); ctx.arc(cx, y + 20, 13, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#10142e';
      ctx.font = '900 12px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(String(i + 1), cx, y + 24);
      ctx.fillStyle = e.isPlayer ? '#ffd166' : '#dbe4ff';
      ctx.font = '800 11px system-ui, sans-serif';
      ctx.fillText(e.name, cx, y + 50);
    });
  }

  function drawMinimap() {
    const mx = 22, my = H - 168, mw = 148, mh = 148;
    panel(mx - 6, my - 6, mw + 12, mh + 12, 0.5);
    ctx.strokeStyle = 'rgba(220,230,255,0.85)';
    ctx.lineWidth = 5;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    outline.forEach((p, i) => {
      const x = mx + p.x * mw, y = my + p.y * mh;
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    });
    ctx.closePath(); ctx.stroke();
    const dot = (dist, color, r) => {
      const idx = Math.floor(wrapZ(dist) / SEG_LEN) % outline.length;
      const p = outline[idx];
      ctx.fillStyle = color;
      ctx.beginPath(); ctx.arc(mx + p.x * mw, my + p.y * mh, r, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#10142e'; ctx.lineWidth = 1.5; ctx.stroke();
    };
    for (const r of rivals) dot(r.dist, r.racer.body, 4.5);
    dot(player.dist, '#ffd166', 6.5);
  }

  function drawSpeedometer() {
    const cx = W - 104, cy = H - 92, r = 72;
    panel(cx - r - 14, cy - r - 14, (r + 14) * 2, (r + 14) * 2, 0.5);
    const ratio = clamp(player.speed / (MAX_SPEED * 1.42), 0, 1);
    ctx.strokeStyle = 'rgba(255,255,255,0.22)';
    ctx.lineWidth = 11;
    ctx.beginPath(); ctx.arc(cx, cy, r - 8, Math.PI * 0.78, Math.PI * 2.22); ctx.stroke();
    ctx.strokeStyle = state.raceTime < player.boostUntil ? '#fb8500' : '#4cc9f0';
    ctx.beginPath();
    ctx.arc(cx, cy, r - 8, Math.PI * 0.78, Math.PI * (0.78 + 1.44 * ratio));
    ctx.stroke();
    ctx.fillStyle = '#fff';
    ctx.font = '900 40px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(String(Math.round(player.speed / 62)), cx, cy + 12);
    ctx.font = '700 13px system-ui, sans-serif';
    ctx.fillStyle = '#c9d4ff';
    ctx.fillText('km/h', cx, cy + 34);
    if (player.offroad && player.speed > 800) {
      ctx.fillStyle = '#ffd166';
      ctx.font = '800 14px system-ui, sans-serif';
      ctx.fillText('OFF ROAD!', cx, cy + 56);
    }
  }

  function drawTitle() {
    ctx.fillStyle = 'rgba(6,8,24,0.34)';
    ctx.fillRect(0, 0, W, H);
    ctx.textAlign = 'center';
    ctx.font = '900 74px system-ui, sans-serif';
    ctx.fillStyle = '#ffd166';
    ctx.strokeStyle = 'rgba(8,12,32,0.9)'; ctx.lineWidth = 12;
    ctx.strokeText('LANTERN', W / 2, 128);
    ctx.fillText('LANTERN', W / 2, 128);
    ctx.fillStyle = '#fff';
    ctx.strokeText('GRAND PRIX', W / 2, 202);
    ctx.fillText('GRAND PRIX', W / 2, 202);
    ctx.font = '700 21px system-ui, sans-serif';
    ctx.fillStyle = '#dbe4ff';
    ctx.fillText('Moonlit Harbor Kart Cup · 8 karts · 3 laps · one pier shortcut', W / 2, 240);
    panel(W / 2 - 330, 268, 660, 150, 0.68);
    ctx.fillStyle = '#fff';
    ctx.font = '600 18px system-ui, sans-serif';
    const lines = [
      'W / ↑ accelerate · S / ↓ brake · A D or mouse steer',
      'Hold SHIFT into a turn to drift — release for a boost',
      'Drive through ? crates, SPACE fires your item',
      'Ember Peppers, Bubble Shields, Ink Slicks, Seeker Lanterns',
      'P pause · R restart · M mute',
    ];
    lines.forEach((line, i) => ctx.fillText(line, W / 2, 302 + i * 27));
    const pulse = 0.75 + 0.25 * Math.sin(state.time * 4);
    ctx.globalAlpha = pulse;
    ctx.font = '900 30px system-ui, sans-serif';
    ctx.fillStyle = '#06d6a0';
    ctx.fillText('PRESS ENTER OR CLICK TO RACE', W / 2, 472);
    ctx.globalAlpha = 1;
  }

  function drawResults() {
    if (!state.results) return;
    for (const c of state.confetti) {
      ctx.save();
      ctx.translate(c.x, c.y); ctx.rotate(c.rot);
      ctx.fillStyle = c.color;
      ctx.fillRect(-5, -3, 10, 6);
      ctx.restore();
    }
    const place = state.results.findIndex((e) => e.isPlayer) + 1;
    panel(W / 2 - 270, 74, 540, 392, 0.78);
    ctx.textAlign = 'center';
    ctx.font = '900 37px system-ui, sans-serif';
    ctx.fillStyle = place === 1 ? '#ffd166' : '#fff';
    ctx.fillText(place === 1 ? 'LANTERN CUP CHAMPION' : `FINISHED ${place}${['st', 'nd', 'rd'][place - 1] || 'th'}`,
      W / 2, 132);
    ctx.font = '600 17px system-ui, sans-serif';
    ctx.fillStyle = '#c9d4ff';
    ctx.fillText(`Your time ${fmtTime(player.finishTime)}${player.bestLap ? ` · best lap ${fmtTime(player.bestLap)}` : ''}`, W / 2, 162);
    state.results.forEach((e, i) => {
      const y = 196 + i * 31;
      if (e.isPlayer) {
        ctx.fillStyle = 'rgba(255,209,102,0.22)';
        ctx.fillRect(W / 2 - 238, y - 21, 476, 28);
      }
      ctx.fillStyle = e.color;
      ctx.beginPath(); ctx.arc(W / 2 - 205, y - 6, 11, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#10142e';
      ctx.font = '900 12px system-ui, sans-serif';
      ctx.fillText(String(i + 1), W / 2 - 205, y - 2);
      ctx.textAlign = 'left';
      ctx.fillStyle = e.isPlayer ? '#ffd166' : '#fff';
      ctx.font = '800 19px system-ui, sans-serif';
      ctx.fillText(e.name, W / 2 - 180, y);
      ctx.textAlign = 'right';
      ctx.font = '600 16px system-ui, sans-serif';
      ctx.fillStyle = '#c9d4ff';
      ctx.fillText(e.finishTime > 0 ? fmtTime(e.finishTime) : 'still racing…', W / 2 + 228, y);
      ctx.textAlign = 'center';
    });
    ctx.font = '800 19px system-ui, sans-serif';
    ctx.fillStyle = '#06d6a0';
    ctx.fillText('ENTER / CLICK — race again', W / 2, 448);
  }

  function render() {
    ctx.save();
    if (state.shake > 0) {
      ctx.translate((Math.random() - 0.5) * state.shake * 16, (Math.random() - 0.5) * state.shake * 12);
    }
    drawSky(ctx, W, H, state.time, state.skyShift);
    renderRoad();
    drawWorldActors();
    for (const p of state.particles) {
      if (p.kind === 'smoke') drawSmoke(ctx, p.x, p.y, p.r, 0.34 * (p.life / p.maxLife));
      else {
        ctx.fillStyle = `rgba(255,209,102,${p.life / p.maxLife})`;
        ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
      }
    }
    drawPlayer();
    ctx.restore();
    drawHUD();
    if (state.mode === 'title') drawTitle();
    if (state.mode === 'finished') drawResults();
  }

  return { render };
}

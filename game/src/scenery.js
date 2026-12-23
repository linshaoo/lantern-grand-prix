// scenery.js — the night harbour around the track: sky, moon, ferris wheel,
// lighthouse beam, skyline, and the roadside sprites (lanterns, pines,
// festival stalls, grandstands, boats, pier posts).
const stars = Array.from({ length: 130 }, (_, i) => ({
  x: ((i * 173) % 960) / 960,
  y: ((i * 97) % 250) / 540,
  r: 0.6 + ((i * 31) % 10) / 8,
  tw: (i % 7) / 7,
}));

export function drawSky(ctx, W, H, time, skyShift) {
  const g = ctx.createLinearGradient(0, 0, 0, H * 0.62);
  g.addColorStop(0, '#0d1440');
  g.addColorStop(0.55, '#27306e');
  g.addColorStop(0.85, '#7a4a7e');
  g.addColorStop(1, '#e8836b');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  // stars
  for (const s of stars) {
    ctx.globalAlpha = 0.35 + 0.55 * Math.abs(Math.sin(time * 0.7 + s.tw * 6.28));
    ctx.fillStyle = '#eaf2ff';
    ctx.beginPath();
    ctx.arc(((s.x * W - skyShift * 14) % W + W) % W, s.y * H, s.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  // moon with halo
  const mx = W * 0.82 - skyShift * 22, my = H * 0.16;
  const halo = ctx.createRadialGradient(mx, my, 8, mx, my, 90);
  halo.addColorStop(0, 'rgba(255,240,200,0.55)');
  halo.addColorStop(1, 'rgba(255,240,200,0)');
  ctx.fillStyle = halo;
  ctx.fillRect(mx - 95, my - 95, 190, 190);
  ctx.fillStyle = '#fff3d6';
  ctx.beginPath(); ctx.arc(mx, my, 30, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(230,205,160,0.8)';
  for (const [dx, dy, r] of [[-9, -6, 6], [11, 8, 4.5], [4, -14, 3.5]]) {
    ctx.beginPath(); ctx.arc(mx + dx, my + dy, r, 0, Math.PI * 2); ctx.fill();
  }
  drawSkyline(ctx, W, H, time, skyShift);
}

function drawSkyline(ctx, W, H, time, skyShift) {
  const horizon = H * 0.545;
  // far hills
  ctx.fillStyle = '#1c2450';
  ctx.beginPath();
  ctx.moveTo(0, horizon);
  for (let x = 0; x <= W; x += 48) {
    const y = horizon - 26 - 30 * Math.abs(Math.sin((x + skyShift * 30) * 0.006));
    ctx.lineTo(x, y);
  }
  ctx.lineTo(W, horizon);
  ctx.closePath(); ctx.fill();
  // harbour rooftops with lit windows
  ctx.fillStyle = '#141b3d';
  const shift = ((skyShift * 46) % 96 + 96) % 96;
  for (let i = -1; i < 12; i++) {
    const bx = i * 96 - shift;
    const bh = 34 + ((i * 53) % 40 + 40) % 40;
    ctx.fillRect(bx, horizon - bh, 78, bh);
    ctx.beginPath();
    ctx.moveTo(bx - 4, horizon - bh);
    ctx.lineTo(bx + 39, horizon - bh - 16);
    ctx.lineTo(bx + 82, horizon - bh);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,205,110,0.9)';
    for (let wy = 0; wy < 3; wy++)
      for (let wx = 0; wx < 4; wx++)
        if ((i * 7 + wx * 3 + wy * 5) % 3 !== 0)
          ctx.fillRect(bx + 10 + wx * 17, horizon - bh + 10 + wy * 15, 7, 9);
    ctx.fillStyle = '#141b3d';
  }
  drawFerrisWheel(ctx, W * 0.13 - skyShift * 34, horizon - 62, 56, time);
  drawLighthouse(ctx, W * 0.94 - skyShift * 34, horizon, time);
}

function drawFerrisWheel(ctx, cx, cy, r, time) {
  ctx.save();
  ctx.strokeStyle = 'rgba(190,210,255,0.85)';
  ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.arc(cx, cy, r * 0.72, 0, Math.PI * 2); ctx.stroke();
  const rot = time * 0.12;
  const cabinColors = ['#ffb703', '#ef476f', '#4cc9f0', '#06d6a0', '#f15bb5', '#ffd166'];
  for (let i = 0; i < 12; i++) {
    const a = rot + (i / 12) * Math.PI * 2;
    const x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r;
    ctx.strokeStyle = 'rgba(190,210,255,0.55)';
    ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(x, y); ctx.stroke();
    ctx.fillStyle = cabinColors[i % cabinColors.length];
    ctx.fillRect(x - 6, y - 2, 12, 10);
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.fillRect(x - 4, y, 8, 4);
  }
  ctx.strokeStyle = '#2a3568'; ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(cx - r * 0.55, cy + r + 34); ctx.lineTo(cx, cy);
  ctx.lineTo(cx + r * 0.55, cy + r + 34);
  ctx.stroke();
  ctx.restore();
}

function drawLighthouse(ctx, x, horizon, time) {
  const h = 108;
  // sweeping beam
  const ang = Math.sin(time * 0.45) * 0.5 - 0.12;
  ctx.save();
  ctx.translate(x, horizon - h + 8);
  ctx.rotate(ang);
  const beam = ctx.createLinearGradient(0, 0, -330, 0);
  beam.addColorStop(0, 'rgba(255,240,190,0.5)');
  beam.addColorStop(1, 'rgba(255,240,190,0)');
  ctx.fillStyle = beam;
  ctx.beginPath();
  ctx.moveTo(0, 0); ctx.lineTo(-330, -34); ctx.lineTo(-330, 34);
  ctx.closePath(); ctx.fill();
  ctx.restore();
  for (let i = 0; i < 5; i++) {
    ctx.fillStyle = i % 2 ? '#e9edf2' : '#d64550';
    const wTop = 15 - i * 1.4, wBot = 16.5 - i * 1.4;
    const y0 = horizon - (i + 1) * (h / 5), y1 = horizon - i * (h / 5);
    ctx.beginPath();
    ctx.moveTo(x - wBot, y1); ctx.lineTo(x + wBot, y1);
    ctx.lineTo(x + wTop, y0); ctx.lineTo(x - wTop, y0);
    ctx.closePath(); ctx.fill();
  }
  ctx.fillStyle = '#ffd166';
  ctx.fillRect(x - 8, horizon - h - 8, 16, 13);
  ctx.fillStyle = '#23263a';
  ctx.beginPath();
  ctx.moveTo(x - 12, horizon - h - 8); ctx.lineTo(x, horizon - h - 22); ctx.lineTo(x + 12, horizon - h - 8);
  ctx.closePath(); ctx.fill();
}

// Roadside sprite at ground point (x, y); unit = pixels per world unit.
export function drawSprite(ctx, kind, x, y, unit, time, seed) {
  const u = unit;
  if (u <= 0) return;
  ctx.save();
  ctx.translate(x, y);
  if (kind === 'lantern') {
    const hgt = 2350 * u;
    ctx.fillStyle = '#2b2135';
    ctx.fillRect(-28 * u, -hgt, 56 * u, hgt);
    ctx.fillRect(-150 * u, -hgt, 300 * u, 42 * u);
    for (const s of [-1, 1]) {
      const lx = s * 150 * u, ly = -hgt + 300 * u;
      const glow = ctx.createRadialGradient(lx, ly, 10 * u, lx, ly, 330 * u);
      glow.addColorStop(0, 'rgba(255,190,90,0.55)');
      glow.addColorStop(1, 'rgba(255,140,0,0)');
      ctx.fillStyle = glow;
      ctx.fillRect(lx - 340 * u, ly - 340 * u, 680 * u, 680 * u);
      ctx.fillStyle = seed % 2 ? '#ff9e4f' : '#ffd166';
      ctx.beginPath(); ctx.ellipse(lx, ly, 150 * u, 195 * u, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(160,70,20,0.65)'; ctx.lineWidth = Math.max(1, 16 * u);
      for (const t of [-0.6, 0, 0.6]) {
        ctx.beginPath();
        ctx.ellipse(lx, ly, Math.max(8 * u, Math.abs(t) * 150 * u), 195 * u, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.fillStyle = '#7a3c00';
      ctx.fillRect(lx - 60 * u, ly - 235 * u, 120 * u, 44 * u);
      ctx.fillRect(lx - 60 * u, ly + 192 * u, 120 * u, 44 * u);
    }
  } else if (kind === 'pine') {
    const hgt = 3000 * u;
    ctx.fillStyle = '#3a2a20';
    ctx.fillRect(-55 * u, -hgt * 0.22, 110 * u, hgt * 0.22);
    for (let i = 0; i < 4; i++) {
      const wdt = (1150 - i * 230) * u;
      const y0 = -hgt * (0.16 + i * 0.2);
      ctx.fillStyle = ['#14532d', '#166534', '#15803d', '#16a34a'][i];
      ctx.beginPath();
      ctx.moveTo(-wdt, y0); ctx.lineTo(wdt, y0); ctx.lineTo(0, y0 - hgt * 0.34);
      ctx.closePath(); ctx.fill();
    }
    ctx.fillStyle = '#ffd166';
    ctx.beginPath(); ctx.arc(0, -hgt * 1.02, Math.max(1.5, 60 * u), 0, Math.PI * 2); ctx.fill();
  } else if (kind === 'stall') {
    const wdt = 1900 * u, hgt = 1500 * u;
    ctx.fillStyle = '#5b3a29';
    ctx.fillRect(-wdt / 2, -hgt * 0.55, wdt, hgt * 0.55);
    ctx.fillStyle = '#8a5a3b';
    ctx.fillRect(-wdt / 2, -hgt * 0.62, wdt, hgt * 0.12);
    for (let i = 0; i < 6; i++) {
      ctx.fillStyle = i % 2 ? '#f4f1de' : '#d64550';
      ctx.beginPath();
      ctx.moveTo(-wdt * 0.58 + i * wdt * 0.193, -hgt * 0.62);
      ctx.lineTo(-wdt * 0.58 + (i + 1) * wdt * 0.193, -hgt * 0.62);
      ctx.lineTo(-wdt * 0.44 + (i + 0.5) * wdt * 0.147, -hgt);
      ctx.closePath(); ctx.fill();
    }
    const goods = ['#ffb703', '#ef476f', '#06d6a0', '#4cc9f0'];
    for (let i = 0; i < 8; i++) {
      ctx.fillStyle = goods[(i + seed) % 4];
      ctx.beginPath();
      ctx.arc(-wdt * 0.38 + i * wdt * 0.11, -hgt * 0.68, 85 * u, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (kind === 'grandstand') {
    const wdt = 5200 * u, hgt = 2400 * u;
    ctx.fillStyle = '#232a4d';
    ctx.fillRect(-wdt / 2, -hgt, wdt, hgt);
    ctx.fillStyle = '#d64550';
    ctx.beginPath();
    ctx.moveTo(-wdt * 0.56, -hgt); ctx.lineTo(0, -hgt * 1.22); ctx.lineTo(wdt * 0.56, -hgt);
    ctx.closePath(); ctx.fill();
    const crowd = ['#ffd166', '#ef476f', '#4cc9f0', '#f4f1de', '#06d6a0'];
    for (let row = 0; row < 5; row++)
      for (let i = 0; i < 22; i++) {
        ctx.fillStyle = crowd[(i * 3 + row + seed) % 5];
        const bob = Math.sin(time * 4 + i * 1.3 + row) * 26 * u;
        ctx.beginPath();
        ctx.arc(-wdt * 0.44 + i * wdt * 0.042, -hgt * 0.82 + row * hgt * 0.16 + bob, 62 * u, 0, Math.PI * 2);
        ctx.fill();
      }
  } else if (kind === 'bannerPole') {
    const hgt = 2900 * u;
    ctx.fillStyle = '#39406e';
    ctx.fillRect(-34 * u, -hgt, 68 * u, hgt);
    ctx.fillStyle = '#ffd166';
    ctx.beginPath(); ctx.arc(0, -hgt - 70 * u, 85 * u, 0, Math.PI * 2); ctx.fill();
  } else if (kind === 'pierPost') {
    ctx.fillStyle = '#4a3524';
    ctx.fillRect(-70 * u, -620 * u, 140 * u, 900 * u);
    ctx.fillStyle = '#ffd166';
    ctx.beginPath(); ctx.arc(0, -700 * u, 95 * u, 0, Math.PI * 2); ctx.fill();
  } else if (kind === 'boat') {
    const wdt = 2600 * u;
    const bob = Math.sin(time * 1.4 + seed) * 60 * u;
    ctx.translate(0, bob);
    ctx.fillStyle = '#7a3c2e';
    ctx.beginPath();
    ctx.moveTo(-wdt / 2, -320 * u); ctx.lineTo(wdt / 2, -320 * u);
    ctx.lineTo(wdt * 0.34, 60 * u); ctx.lineTo(-wdt * 0.34, 60 * u);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#f4f1de';
    ctx.fillRect(-wdt * 0.5, -400 * u, wdt, 85 * u);
    ctx.strokeStyle = '#2b2135'; ctx.lineWidth = Math.max(1.5, 34 * u);
    ctx.beginPath(); ctx.moveTo(0, -380 * u); ctx.lineTo(0, -1750 * u); ctx.stroke();
    ctx.fillStyle = '#fff8e7';
    ctx.beginPath();
    ctx.moveTo(40 * u, -1720 * u); ctx.lineTo(40 * u, -480 * u); ctx.lineTo(wdt * 0.4, -480 * u);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffd166';
    ctx.beginPath(); ctx.arc(0, -1820 * u, 80 * u, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}
